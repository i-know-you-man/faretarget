import { getCachedValue, setCachedValue, withSingleflight } from "./cache";
import { normalizeCurrency } from "./currency";
import type { CurrencyCode } from "./types";

export interface CachedTravelpayoutsTicket {
  origin: string;
  origin_airport?: string;
  destination: string;
  destination_airport?: string;
  airline: string;
  flight_number?: string;
  departure_at: string;
  return_at?: string;
  price: number;
  transfers: number;
  return_transfers?: number;
  duration?: number;
  duration_to?: number;
  duration_back?: number;
  link?: string;
}

const MEMORY_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes per Worker isolate
const SUPABASE_CACHE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours shared across isolates

const g = globalThis as unknown as {
  __taMonthlyTableMissingUntil?: number;
};

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ""
  ).trim();
  return { url, key, configured: Boolean(url && key) };
}

function buildSupabaseHeaders(apiKey: string, json = false): Record<string, string> {
  const headers: Record<string, string> = { apikey: apiKey };
  if (apiKey.startsWith("eyJ") && apiKey.split(".").length === 3) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  if (json) {
    headers["Content-Type"] = "application/json";
  }
  return headers;
}

export function buildMonthlyCacheKey(params: {
  origin: string;
  destination: string;
  depMonth: string;
  retMonth?: string | null;
  directOnly: boolean;
  currency?: CurrencyCode | string;
}): string {
  const orig = params.origin.trim().toUpperCase();
  const dest = params.destination.trim().toUpperCase();
  const retPart = params.retMonth ? params.retMonth.slice(0, 7) : "OW";
  const stopPart = params.directOnly ? "direct" : "all";
  const currPart = (normalizeCurrency(params.currency) || "THB").toUpperCase();
  return `${orig}|${dest}|${params.depMonth.slice(0, 7)}|${retPart}|${stopPart}|${currPart}`;
}

async function readMonthlyCacheFromSupabase(
  cacheKey: string
): Promise<CachedTravelpayoutsTicket[] | null> {
  if (Date.now() < (g.__taMonthlyTableMissingUntil || 0)) return null;
  const sb = getSupabaseConfig();
  if (!sb.configured) return null;

  try {
    const cutoffIso = new Date(Date.now() - SUPABASE_CACHE_TTL_MS).toISOString();
    const qs = new URLSearchParams({
      cache_key: `eq.${cacheKey}`,
      updated_at: `gte.${cutoffIso}`,
      select: "tickets_json",
      limit: "1",
    });
    const resp = await fetch(`${sb.url}/rest/v1/monthly_fare_cache?${qs.toString()}`, {
      headers: buildSupabaseHeaders(sb.key),
      signal: AbortSignal.timeout(2500),
    });

    if (resp.status === 404) {
      g.__taMonthlyTableMissingUntil = Date.now() + 5 * 60_000;
      return null;
    }
    if (!resp.ok) return null;

    const rows = (await resp.json()) as Array<{ tickets_json?: unknown }>;
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const raw = rows[0]?.tickets_json;
    return Array.isArray(raw) ? (raw as CachedTravelpayoutsTicket[]) : null;
  } catch {
    return null;
  }
}

async function upsertMonthlyCacheToSupabase(params: {
  cacheKey: string;
  origin: string;
  destination: string;
  depMonth: string;
  retMonth?: string | null;
  directOnly: boolean;
  tickets: CachedTravelpayoutsTicket[];
}): Promise<void> {
  if (Date.now() < (g.__taMonthlyTableMissingUntil || 0)) return;
  const sb = getSupabaseConfig();
  if (!sb.configured) return;

  try {
    const resp = await fetch(
      `${sb.url}/rest/v1/monthly_fare_cache?on_conflict=cache_key`,
      {
        method: "POST",
        headers: {
          ...buildSupabaseHeaders(sb.key, true),
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify({
          cache_key: params.cacheKey,
          origin_code: params.origin.trim().toUpperCase(),
          dest_iata: params.destination.trim().toUpperCase(),
          month_yyyy_mm: params.depMonth.slice(0, 7),
          trip_type: params.retMonth ? "Round-trip" : "One-way",
          direct_only: params.directOnly,
          tickets_json: params.tickets,
          updated_at: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(2500),
      }
    );
    if (resp.status === 404) {
      g.__taMonthlyTableMissingUntil = Date.now() + 5 * 60_000;
    }
  } catch {
    // Non-fatal: memory cache still holds the month data
  }
}

/**
 * Retrieves cached monthly Travelpayouts tickets (Tier 1: 20m RAM -> Tier 2: 2h Supabase),
 * or invokes `fetcher` once via singleflight and persists the result for 2 hours.
 */
export async function getOrFetchMonthlyTickets(params: {
  origin: string;
  destination: string;
  depMonth: string;
  retMonth?: string | null;
  directOnly: boolean;
  currency?: CurrencyCode;
  fetcher: () => Promise<CachedTravelpayoutsTicket[]>;
}): Promise<{ tickets: CachedTravelpayoutsTicket[]; cacheHit: boolean }> {
  const cacheKey = buildMonthlyCacheKey({
    origin: params.origin,
    destination: params.destination,
    depMonth: params.depMonth,
    retMonth: params.retMonth,
    directOnly: params.directOnly,
    currency: params.currency,
  });
  const memKey = `mfc:${cacheKey}`;

  const memHit = getCachedValue<CachedTravelpayoutsTicket[]>(memKey);
  if (memHit) {
    return { tickets: memHit, cacheHit: true };
  }

  const { data } = await withSingleflight(memKey, async () => {
    const sbHit = await readMonthlyCacheFromSupabase(cacheKey);
    if (sbHit) {
      setCachedValue(memKey, sbHit, MEMORY_CACHE_TTL_MS);
      return { tickets: sbHit, cacheHit: true };
    }

    const fresh = await params.fetcher();
    if (fresh.length > 0) {
      setCachedValue(memKey, fresh, MEMORY_CACHE_TTL_MS);
      await upsertMonthlyCacheToSupabase({
        cacheKey,
        origin: params.origin,
        destination: params.destination,
        depMonth: params.depMonth,
        retMonth: params.retMonth,
        directOnly: params.directOnly,
        tickets: fresh,
      });
    }
    return { tickets: fresh, cacheHit: false };
  });

  return data;
}
