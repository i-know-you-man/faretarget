import { getCachedValue, setCachedValue, withSingleflight } from "./cache";
import {
  SEO_ROUTE_GUIDES,
  toStaticDynamicGuide,
  type DynamicSeoRouteGuide,
  type RoutePriceSource,
  type SeoRouteGuide,
} from "./seo-routes";
import { getBangkokTodayIso } from "./validation";

const ROUTE_GUIDES_ALL_CACHE_KEY = "route_guides:all:v1";
const ROUTE_GUIDE_SLUG_CACHE_PREFIX = "route_guides:slug:v1:";
const ROUTE_GUIDES_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

interface RouteLiveSpec {
  /** Travelpayouts metro/airport destination codes to query (BKK metro covers BKK+DMK) */
  tpDests: string[];
  /** Matching destination airport IATAs for recent FareTarget scan history lookup */
  iatas: string[];
}

const ROUTE_LIVE_SPECS: Record<string, RouteLiveSpec> = {
  "bkk-to-tyo": { tpDests: ["TYO"], iatas: ["NRT", "HND"] },
  "bkk-to-osa": { tpDests: ["OSA"], iatas: ["KIX", "ITM"] },
  "bkk-to-icn": { tpDests: ["SEL", "PUS"], iatas: ["ICN", "GMP", "PUS", "CJU"] },
  "bkk-to-tpe": { tpDests: ["TPE", "KHH"], iatas: ["TPE", "TSA", "KHH"] },
  "bkk-to-sin": { tpDests: ["SIN"], iatas: ["SIN"] },
  "bkk-to-hkg": { tpDests: ["HKG"], iatas: ["HKG"] },
  "bkk-to-cdg": { tpDests: ["PAR"], iatas: ["CDG", "ORY"] },
  "bkk-to-dad": { tpDests: ["DAD", "HAN", "SGN", "PQC"], iatas: ["DAD", "HAN", "SGN", "PQC", "CXR"] },
};

interface FareSample {
  priceThb: number;
  originIata: string;
  destIata: string;
  depDate: string;
  retDate: string | null;
  airline: string;
  source: "travelpayouts" | "supabase";
}

interface TravelpayoutsTicketRow {
  origin?: string;
  origin_airport?: string;
  destination?: string;
  destination_airport?: string;
  airline?: string;
  departure_at?: string;
  return_at?: string;
  price?: number;
}

interface SupabaseResultRow {
  origin_iata?: string;
  dest_iata?: string;
  dep_date?: string | null;
  ret_date?: string | null;
  price_per_pax?: number | null;
  bundled_price?: number | null;
  airline_summary?: string | null;
}

function roundCleanThb(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round(value / 10) * 10;
}

function summarizeSamples(samples: FareSample[]): {
  medianThb: number | null;
  minSample: FareSample | null;
  hasTp: boolean;
  hasSb: boolean;
} {
  if (samples.length === 0) {
    return { medianThb: null, minSample: null, hasTp: false, hasSb: false };
  }

  // Deduplicate identical (origin, dest, depDate, retDate) keeping lowest fare
  const deduped = new Map<string, FareSample>();
  for (const s of samples) {
    const key = `${s.originIata}|${s.destIata}|${s.depDate}|${s.retDate || ""}`;
    const prev = deduped.get(key);
    if (!prev || s.priceThb < prev.priceThb) {
      deduped.set(key, s);
    }
  }

  const sorted = Array.from(deduped.values()).sort((a, b) => a.priceThb - b.priceThb);
  const midIdx = Math.floor(sorted.length / 2);
  const medianRaw =
    sorted.length % 2 === 1
      ? sorted[midIdx].priceThb
      : (sorted[midIdx - 1].priceThb + sorted[midIdx].priceThb) / 2;

  return {
    medianThb: roundCleanThb(medianRaw),
    minSample: sorted[0],
    hasTp: sorted.some((s) => s.source === "travelpayouts"),
    hasSb: sorted.some((s) => s.source === "supabase"),
  };
}

async function fetchTravelpayoutsDestinationOffers(params: {
  token: string;
  destination: string;
  oneWay: boolean;
  todayIso: string;
}): Promise<FareSample[]> {
  const qs = new URLSearchParams({
    origin: "BKK",
    destination: params.destination,
    currency: "thb",
    sorting: "price",
    direct: "false",
    one_way: params.oneWay ? "true" : "false",
    limit: "20",
    token: params.token,
  });

  try {
    const resp = await fetch(
      `https://api.travelpayouts.com/aviasales/v3/prices_for_dates?${qs.toString()}`,
      {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(4500),
      }
    );
    if (!resp.ok) return [];
    const json = (await resp.json()) as {
      success?: boolean;
      data?: TravelpayoutsTicketRow[];
    };
    if (!json.success || !Array.isArray(json.data)) return [];

    const samples: FareSample[] = [];
    for (const row of json.data) {
      const price = Math.round(Number(row.price || 0));
      const depDate = (row.departure_at || "").slice(0, 10);
      const retDate = row.return_at ? row.return_at.slice(0, 10) : null;
      if (price < 500 || !depDate || depDate < params.todayIso) continue;
      if (!params.oneWay && !retDate) continue;

      samples.push({
        priceThb: price,
        originIata: (row.origin_airport || row.origin || "BKK").trim().toUpperCase(),
        destIata: (row.destination_airport || row.destination || params.destination)
          .trim()
          .toUpperCase(),
        depDate,
        retDate: params.oneWay ? null : retDate,
        airline: (row.airline || "").trim().toUpperCase(),
        source: "travelpayouts",
      });
    }
    return samples;
  } catch {
    return [];
  }
}

async function fetchRecentSupabaseOffers(
  iatas: string[],
  todayIso: string
): Promise<Map<string, FareSample[]>> {
  const byIata = new Map<string, FareSample[]>();
  const sbUrl = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const sbKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ""
  ).trim();
  if (!sbUrl || !sbKey || iatas.length === 0) return byIata;

  const cutoffIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const headers: Record<string, string> = { apikey: sbKey };
  if (sbKey.startsWith("eyJ") && sbKey.split(".").length === 3) {
    headers.Authorization = `Bearer ${sbKey}`;
  }

  const query = new URLSearchParams({
    status: "eq.Priced",
    origin_iata: "in.(BKK,DMK)",
    dest_iata: `in.(${iatas.join(",")})`,
    dep_date: `gte.${todayIso}`,
    created_at: `gte.${cutoffIso}`,
    "search_logs.provider": "eq.travelpayouts",
    select:
      "origin_iata,dest_iata,dep_date,ret_date,price_per_pax,bundled_price,airline_summary,search_logs!inner(provider)",
    order: "created_at.desc",
    limit: "120",
  });

  try {
    const resp = await fetch(`${sbUrl}/rest/v1/search_results?${query.toString()}`, {
      headers,
      signal: AbortSignal.timeout(3500),
    });
    if (!resp.ok) return byIata;
    const rows = (await resp.json()) as SupabaseResultRow[];
    if (!Array.isArray(rows)) return byIata;

    for (const row of rows) {
      const destIata = (row.dest_iata || "").trim().toUpperCase();
      const depDate = (row.dep_date || "").slice(0, 10);
      if (!destIata || !depDate || depDate < todayIso) continue;
      const isRoundTrip = Boolean(row.ret_date);
      const rawPrice = isRoundTrip
        ? Number(row.bundled_price || row.price_per_pax || 0)
        : Number(row.price_per_pax || 0);
      const price = Math.round(rawPrice);
      if (price < 500) continue;

      const list = byIata.get(destIata) || [];
      list.push({
        priceThb: price,
        originIata: (row.origin_iata || "BKK").trim().toUpperCase(),
        destIata,
        depDate,
        retDate: row.ret_date ? row.ret_date.slice(0, 10) : null,
        airline: (row.airline_summary || "").trim(),
        source: "supabase",
      });
      byIata.set(destIata, list);
    }
    return byIata;
  } catch {
    return byIata;
  }
}

function resolvePriceSource(hasTp: boolean, hasSb: boolean): RoutePriceSource {
  if (hasTp && hasSb) return "hybrid";
  if (hasTp) return "travelpayouts";
  if (hasSb) return "supabase";
  return "static";
}

function buildDynamicGuide(
  base: SeoRouteGuide,
  rtSamples: FareSample[],
  owSamples: FareSample[],
  updatedAtIso: string
): DynamicSeoRouteGuide {
  const rtStats = summarizeSamples(rtSamples);
  const owStats = summarizeSamples(owSamples);
  const fallback = toStaticDynamicGuide(base);

  const hasRt = rtStats.medianThb !== null;
  const hasOw = owStats.medianThb !== null;
  if (!hasRt && !hasOw) {
    return fallback;
  }

  const priceSource = resolvePriceSource(
    rtStats.hasTp || owStats.hasTp,
    rtStats.hasSb || owStats.hasSb
  );
  const minSample = rtStats.minSample || owStats.minSample;

  return {
    ...fallback,
    avgRoundTripThb: rtStats.medianThb ?? fallback.avgRoundTripThb,
    avgOneWayThb: owStats.medianThb ?? fallback.avgOneWayThb,
    minRoundTripThb: rtStats.minSample ? roundCleanThb(rtStats.minSample.priceThb) : null,
    minOneWayThb: owStats.minSample ? roundCleanThb(owStats.minSample.priceThb) : null,
    sampleOriginIata: minSample?.originIata || null,
    sampleDestIata: minSample?.destIata || null,
    sampleDepDate: minSample?.depDate || null,
    sampleRetDate: rtStats.minSample?.retDate || null,
    sampleAirline: minSample?.airline || null,
    sampleCount: rtSamples.length + owSamples.length,
    priceSource,
    updatedAt: updatedAtIso,
  };
}

export function getCachedDynamicRouteGuidesSync(): DynamicSeoRouteGuide[] | null {
  return getCachedValue<DynamicSeoRouteGuide[]>(ROUTE_GUIDES_ALL_CACHE_KEY);
}

/**
 * Fetches live round-trip market & recent scan statistics for all popular SEO route guides.
 * Respects Cloudflare Workers' 50-subrequest limit (13 Travelpayouts + 1 Supabase = 14 requests max)
 * and coalesces concurrent requests via 6-hour isolate memory cache + singleflight.
 */
export async function getDynamicRouteGuides(): Promise<{
  guides: DynamicSeoRouteGuide[];
  cached: boolean;
}> {
  const existing = getCachedValue<DynamicSeoRouteGuide[]>(ROUTE_GUIDES_ALL_CACHE_KEY);
  if (existing) {
    return { guides: existing, cached: true };
  }

  const { data } = await withSingleflight(ROUTE_GUIDES_ALL_CACHE_KEY, async () => {
    const todayIso = getBangkokTodayIso();
    const token = (process.env.TRAVELPAYOUTS_API_TOKEN || "").trim();

    const uniqueTpDests = Array.from(
      new Set(
        SEO_ROUTE_GUIDES.flatMap((g) => ROUTE_LIVE_SPECS[g.slug]?.tpDests || [])
      )
    );
    const allIatas = Array.from(
      new Set(
        SEO_ROUTE_GUIDES.flatMap((g) => ROUTE_LIVE_SPECS[g.slug]?.iatas || [])
      )
    );

    const tpByDest = new Map<string, FareSample[]>();
    const [sbByIata] = await Promise.all([
      fetchRecentSupabaseOffers(allIatas, todayIso),
      ...(token
        ? uniqueTpDests.map(async (dest) => {
            const rows = await fetchTravelpayoutsDestinationOffers({
              token,
              destination: dest,
              oneWay: false,
              todayIso,
            });
            tpByDest.set(dest, rows);
          })
        : []),
    ]);

    const nowIso = new Date().toISOString();
    const enriched = SEO_ROUTE_GUIDES.map((base) => {
      const spec = ROUTE_LIVE_SPECS[base.slug];
      if (!spec) return toStaticDynamicGuide(base);

      const rtSamples: FareSample[] = [];
      const owSamples: FareSample[] = [];

      for (const dest of spec.tpDests) {
        rtSamples.push(...(tpByDest.get(dest) || []));
      }
      for (const iata of spec.iatas) {
        for (const s of sbByIata.get(iata) || []) {
          if (s.retDate) {
            rtSamples.push(s);
          } else {
            owSamples.push(s);
          }
        }
      }

      return buildDynamicGuide(base, rtSamples, owSamples, nowIso);
    });

    setCachedValue(ROUTE_GUIDES_ALL_CACHE_KEY, enriched, ROUTE_GUIDES_TTL_MS);
    return enriched;
  });

  return { guides: data, cached: false };
}

/**
 * Fetches live One-Way and Round-Trip fare stats for a single route guide page (/flights/[slug]).
 * Uses only 2-8 upstream requests for that specific route, cached for 6 hours.
 */
export async function getDynamicRouteGuideBySlug(
  slug: string
): Promise<DynamicSeoRouteGuide | null> {
  const base = SEO_ROUTE_GUIDES.find((g) => g.slug.toLowerCase() === slug.toLowerCase());
  if (!base) return null;

  const slugKey = `${ROUTE_GUIDE_SLUG_CACHE_PREFIX}${base.slug}`;
  const cachedSlug = getCachedValue<DynamicSeoRouteGuide>(slugKey);
  if (cachedSlug) return cachedSlug;

  const { data } = await withSingleflight(slugKey, async () => {
    const todayIso = getBangkokTodayIso();
    const token = (process.env.TRAVELPAYOUTS_API_TOKEN || "").trim();
    const spec = ROUTE_LIVE_SPECS[base.slug] || { tpDests: [], iatas: [] };

    const rtSamples: FareSample[] = [];
    const owSamples: FareSample[] = [];

    const [sbByIata] = await Promise.all([
      fetchRecentSupabaseOffers(spec.iatas, todayIso),
      ...(token
        ? spec.tpDests.flatMap((dest) => [
            fetchTravelpayoutsDestinationOffers({
              token,
              destination: dest,
              oneWay: false,
              todayIso,
            }).then((rows) => rtSamples.push(...rows)),
            fetchTravelpayoutsDestinationOffers({
              token,
              destination: dest,
              oneWay: true,
              todayIso,
            }).then((rows) => owSamples.push(...rows)),
          ])
        : []),
    ]);

    for (const iata of spec.iatas) {
      for (const s of sbByIata.get(iata) || []) {
        if (s.retDate) {
          rtSamples.push(s);
        } else {
          owSamples.push(s);
        }
      }
    }

    const nowIso = new Date().toISOString();
    const enriched = buildDynamicGuide(base, rtSamples, owSamples, nowIso);
    setCachedValue(slugKey, enriched, ROUTE_GUIDES_TTL_MS);
    return enriched;
  });

  return data;
}
