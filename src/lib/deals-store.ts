import { normalizeCurrency } from "./currency";
import type {
  CurrencyCode,
  FlightResultItem,
  SearchRequestPayload,
  SearchTypeEventPayload,
  SearchTypeEventType,
} from "./types";

export interface StoredDealRecord extends FlightResultItem {
  currency?: CurrencyCode;
  created_at: string;
  share_clicks: number;
  affiliate_clicks?: number;
}

export interface AffiliateClickLog {
  id: string;
  share_code: string;
  provider: string;
  source: string;
  route: string;
  target_url: string;
  visitor_id?: string;
  ip_hash?: string;
  country_code?: string;
  user_city?: string;
  user_region?: string;
  device_type?: string;
  created_at: string;
}

export interface SearchLogRecord {
  id: string;
  session_id: string;
  visitor_id: string;
  ip_hash: string;
  lang: string;
  currency: string;
  trip_type: string;
  origins_raw: string;
  dest_query_raw: string;
  dep_date: string | null;
  ret_date: string | null;
  lead_time_days: number | null;
  smart_plus_days: number;
  adults: number;
  children: number;
  stop_filter: string;
  found_count: number;
  no_direct_count: number;
  failed_count: number;
  cheapest_route: string | null;
  cheapest_price: number | null;
  cheapest_airline: string | null;
  cheapest_day_offset: number | null;
  provider: string;
  cache_hit: boolean;
  scan_duration_sec: number;
  country_code: string;
  user_city: string;
  user_region: string;
  device_type: string;
  trigger_source: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  created_at: string;
}

export interface SearchTypeEventRecord {
  id: string;
  session_id: string;
  visitor_id: string;
  ip_hash: string;
  event_type: SearchTypeEventType;
  input_slot: "orig" | "dest" | "preset";
  raw_query: string;
  matched_count: number;
  selected_code: string;
  selected_label: string;
  lang: string;
  country_code: string;
  user_city: string;
  user_region: string;
  device_type: string;
  page_path: string;
  created_at: string;
}

export interface SearchLogMeta {
  sessionId?: string;
  visitorId?: string;
  ipHash?: string;
  provider?: "travelpayouts" | "demo";
  cacheHit?: boolean;
  countryCode?: string;
  userCity?: string;
  userRegion?: string;
  deviceType?: string;
  triggerSource?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}

const g = globalThis as unknown as {
  __taDealsStore?: Map<string, StoredDealRecord>;
  __taClickLogs?: AffiliateClickLog[];
  __taSearchLogs?: SearchLogRecord[];
  __taTypeEvents?: SearchTypeEventRecord[];
};

const localDeals = (g.__taDealsStore ??= new Map());
const localClickLogs = (g.__taClickLogs ??= []);
const localSearchLogs = (g.__taSearchLogs ??= []);
const localTypeEvents = (g.__taTypeEvents ??= []);

const SHARE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

export function generateShareCode(len = 8): string {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < len; i++) {
    out += SHARE_ALPHABET[bytes[i] % SHARE_ALPHABET.length];
  }
  return out;
}

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ""
  ).trim();
  const anon = (process.env.SUPABASE_ANON_KEY || key).trim();
  return { url, key, anon, configured: Boolean(url && key) };
}

function buildHeaders(apiKey: string, json = false): Record<string, string> {
  const headers: Record<string, string> = { apikey: apiKey };
  if (apiKey.startsWith("eyJ") && apiKey.split(".").length === 3) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  if (json) {
    headers["Content-Type"] = "application/json";
  }
  return headers;
}

let missingPhase3ColsUntil = 0;

function stripPhase3Cols(payload: Record<string, unknown>): Record<string, unknown> {
  const legacyPayload = { ...payload };
  delete legacyPayload.visitor_id;
  delete legacyPayload.ip_hash;
  delete legacyPayload.user_city;
  delete legacyPayload.user_region;
  return legacyPayload;
}

/**
 * Insert a row into Supabase REST API.
 * If migration 004 columns aren't created yet (PostgREST PGRST204), strips optional Phase 3
 * columns, caches that state for 5 minutes to save Worker subrequests, and retries once.
 */
async function insertSupabaseRow(
  sb: { url: string; key: string },
  table: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  const useLegacy = Date.now() < missingPhase3ColsUntil;
  const effectivePayload = useLegacy ? stripPhase3Cols(payload) : payload;

  const resp = await fetch(`${sb.url}/rest/v1/${table}`, {
    method: "POST",
    headers: { ...buildHeaders(sb.key, true), Prefer: "return=minimal" },
    body: JSON.stringify(effectivePayload),
  });
  if (resp.ok) return true;

  if (!useLegacy && resp.status === 400) {
    const errText = await resp.text().catch(() => "");
    if (errText.includes("PGRST204")) {
      missingPhase3ColsUntil = Date.now() + 5 * 60_000;
      const retryResp = await fetch(`${sb.url}/rest/v1/${table}`, {
        method: "POST",
        headers: { ...buildHeaders(sb.key, true), Prefer: "return=minimal" },
        body: JSON.stringify(stripPhase3Cols(payload)),
      });
      return retryResp.ok;
    }
  }
  return false;
}

function computeLeadTimeDays(depDateStr: string | null): number | null {
  if (!depDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(depDateStr)) return null;
  const depMs = Date.parse(`${depDateStr}T00:00:00Z`);
  if (!Number.isFinite(depMs)) return null;
  const nowBkkStr = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const todayMs = Date.parse(`${nowBkkStr}T00:00:00Z`);
  return Math.max(0, Math.round((depMs - todayMs) / 86_400_000));
}

export async function saveSearchAndDeals(params: {
  searchId: string;
  req: SearchRequestPayload;
  results: FlightResultItem[];
  durationMs: number;
  meta?: SearchLogMeta;
}): Promise<void> {
  const nowIso = new Date().toISOString();

  // Always assign fresh unique share codes on each stored search so retries/duplicates never collide
  const used = new Set<string>();
  for (const item of params.results) {
    let code = generateShareCode(8);
    while (used.has(code) || localDeals.has(code)) {
      code = generateShareCode(8);
    }
    used.add(code);
    item.share_code = code;

    localDeals.set(code, {
      ...item,
      currency: item.currency || params.req.currency,
      created_at: nowIso,
      share_clicks: 0,
      affiliate_clicks: 0,
    });
  }

  // Keep memory store bounded on localhost
  if (localDeals.size > 3000) {
    const first = localDeals.keys().next().value;
    if (first) localDeals.delete(first);
  }

  const priced = params.results.filter((r) => r.status === "OK" && r.reference_price);
  const cheapest = priced[0];
  const origSet = Array.from(new Set(params.results.map((r) => r.origin)));
  const depDate = params.req.rows[0]?.depDate || null;
  const retDate =
    params.req.tripType === "Round-trip" ? params.req.rows[0]?.retDate || null : null;

  const logRecord: SearchLogRecord = {
    id: params.searchId,
    session_id: (params.meta?.sessionId || params.req.sessionId || "web").slice(0, 64),
    visitor_id: (params.meta?.visitorId || params.req.visitorId || "").slice(0, 64),
    ip_hash: (params.meta?.ipHash || "").slice(0, 64),
    lang: params.req.lang,
    currency: params.req.currency,
    trip_type: params.req.tripType,
    origins_raw: origSet.join(",") || "BKK,DMK",
    dest_query_raw: params.req.rows
      .map((r) => r.dest)
      .filter(Boolean)
      .join(" | "),
    dep_date: depDate,
    ret_date: retDate,
    lead_time_days: computeLeadTimeDays(depDate),
    smart_plus_days: params.req.plusDays,
    adults: params.req.adults,
    children: params.req.children,
    stop_filter: params.req.stopFilter,
    found_count: priced.length,
    no_direct_count: params.results.filter((r) => r.status === "No Direct Flight").length,
    failed_count: params.results.filter((r) => r.status === "Failed").length,
    cheapest_route: cheapest ? `${cheapest.origin}->${cheapest.dest_iata}` : null,
    cheapest_price: cheapest?.reference_price ?? null,
    cheapest_airline: cheapest?.airline_summary || null,
    cheapest_day_offset: cheapest ? cheapest.day_offset : null,
    provider: params.meta?.provider || "demo",
    cache_hit: Boolean(params.meta?.cacheHit),
    scan_duration_sec: Number((params.durationMs / 1000).toFixed(2)),
    country_code: (params.meta?.countryCode || "").slice(0, 8),
    user_city: (params.meta?.userCity || "").slice(0, 80),
    user_region: (params.meta?.userRegion || "").slice(0, 64),
    device_type: (params.meta?.deviceType || "").slice(0, 24),
    trigger_source: (params.meta?.triggerSource || params.req.triggerSource || "manual").slice(
      0,
      32
    ),
    utm_source: (params.meta?.utmSource || params.req.utmSource || "").slice(0, 64),
    utm_medium: (params.meta?.utmMedium || params.req.utmMedium || "").slice(0, 64),
    utm_campaign: (params.meta?.utmCampaign || params.req.utmCampaign || "").slice(0, 64),
    created_at: nowIso,
  };

  localSearchLogs.push(logRecord);
  if (localSearchLogs.length > 1000) localSearchLogs.shift();

  const sb = getSupabaseConfig();
  if (!sb.configured) return;

  try {
    const logPayload: Record<string, unknown> = {
      ...logRecord,
      route_rows_json: params.req.rows,
    };
    delete logPayload.created_at;

    const insertedLog = await insertSupabaseRow(sb, "search_logs", logPayload);
    if (!insertedLog) return;

    const resultRows = params.results.map((item, idx) => ({
      search_id: params.searchId,
      share_code: item.share_code,
      rank: item.status === "OK" ? idx + 1 : null,
      status:
        item.status === "OK"
          ? "Priced"
          : item.status === "No Direct Flight"
            ? "No Direct Flight"
            : "Failed",
      origin_iata: item.origin,
      dest_iata: item.dest_iata,
      city_name: item.city_name,
      country_name: item.country_name,
      dep_date: item.dep_date,
      ret_date: item.ret_date,
      day_offset: item.day_offset,
      stops_label: item.stops_label,
      price_per_pax: item.reference_price,
      family_total_price: item.family_total_price,
      outbound_price: item.outbound_price || null,
      return_price: item.return_price || null,
      bundled_price: item.bundled_price || null,
      airline_summary: item.airline_summary,
      times_summary: item.times_summary,
      skyscanner_url: item.skyscanner_url,
      google_flights_url: item.google_flights_url,
      aviasales_url: item.aviasales_url,
    }));

    if (resultRows.length > 0) {
      await fetch(`${sb.url}/rest/v1/search_results`, {
        method: "POST",
        headers: { ...buildHeaders(sb.key, true), Prefer: "return=minimal" },
        body: JSON.stringify(resultRows),
      });
    }
  } catch {
    // Non-fatal: local store already captured the deal
  }
}

export async function getDealByShareCode(
  shareCode: string
): Promise<StoredDealRecord | null> {
  const clean = (shareCode || "").trim();
  if (!clean) return null;

  const localHit = localDeals.get(clean);
  if (localHit) return localHit;

  const sb = getSupabaseConfig();
  if (!sb.configured) return null;

  try {
    const resp = await fetch(
      `${sb.url}/rest/v1/search_results?share_code=eq.${encodeURIComponent(clean)}&select=*,search_logs(currency)&limit=1`,
      { headers: buildHeaders(sb.key) }
    );
    if (!resp.ok) return null;
    const rows = (await resp.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const r = rows[0];
    const joinedLog = r.search_logs as { currency?: string } | Array<{ currency?: string }> | null | undefined;
    const joinedCurr = Array.isArray(joinedLog) ? joinedLog[0]?.currency : joinedLog?.currency;
    const resolvedCurrency = normalizeCurrency(joinedCurr) || "THB";
    const mapped: StoredDealRecord = {
      route_uid: String(r.id || clean),
      status: r.status === "Priced" ? "OK" : "Failed",
      origin: String(r.origin_iata || "BKK"),
      dest_iata: String(r.dest_iata || ""),
      city_name: String(r.city_name || r.dest_iata || ""),
      airport_name: String(r.city_name || r.dest_iata || ""),
      country_name: String(r.country_name || ""),
      trip_type: r.ret_date ? "Round-trip" : "One-way",
      stop_filter: "All Flights",
      stops_label: String(r.stops_label || "Direct"),
      stops_count: String(r.stops_label || "").toLowerCase().includes("direct") ? 0 : 1,
      dep_date: String(r.dep_date || ""),
      ret_date: r.ret_date ? String(r.ret_date) : null,
      day_offset: Number(r.day_offset || 0),
      outbound_price: Number(r.outbound_price || r.price_per_pax || 0),
      return_price: Number(r.return_price || 0),
      separate_total: Number(r.outbound_price || 0) + Number(r.return_price || 0),
      bundled_price: Number(r.bundled_price || r.price_per_pax || 0),
      reference_price: r.price_per_pax ? Number(r.price_per_pax) : null,
      family_total_price: r.family_total_price ? Number(r.family_total_price) : null,
      currency: resolvedCurrency,
      price_source: "Cached",
      is_demo_data: false,
      outbound_airline: String(r.airline_summary || ""),
      outbound_times: String(r.times_summary || ""),
      return_airline: String(r.airline_summary || ""),
      return_times: "",
      bundled_airline: String(r.airline_summary || ""),
      bundled_times: String(r.times_summary || ""),
      airline_summary: String(r.airline_summary || ""),
      times_summary: String(r.times_summary || ""),
      same_price_count: 1,
      same_price_flights: [],
      google_flights_url: String(r.google_flights_url || "https://www.google.com/travel/flights"),
      skyscanner_url: String(r.skyscanner_url || "https://www.skyscanner.co.th/"),
      aviasales_url: String(r.aviasales_url || "https://www.aviasales.com/"),
      share_code: clean,
      created_at: String(r.created_at || new Date().toISOString()),
      share_clicks: Number(r.share_clicks || 0),
    };
    return mapped;
  } catch {
    return null;
  }
}

export async function recordAffiliateClick(params: {
  shareCode: string;
  provider: string;
  source: string;
  route: string;
  targetUrl: string;
  visitorId?: string;
  ipHash?: string;
  countryCode?: string;
  userCity?: string;
  userRegion?: string;
  deviceType?: string;
}): Promise<string> {
  const clickId = generateShareCode(10);
  const entry: AffiliateClickLog = {
    id: clickId,
    share_code: params.shareCode,
    provider: params.provider,
    source: params.source,
    route: params.route,
    target_url: params.targetUrl,
    visitor_id: (params.visitorId || "").slice(0, 64),
    ip_hash: (params.ipHash || "").slice(0, 64),
    country_code: (params.countryCode || "").slice(0, 8),
    user_city: (params.userCity || "").slice(0, 80),
    user_region: (params.userRegion || "").slice(0, 64),
    device_type: (params.deviceType || "").slice(0, 24),
    created_at: new Date().toISOString(),
  };

  localClickLogs.push(entry);
  if (localClickLogs.length > 2000) localClickLogs.shift();

  const existing = localDeals.get(params.shareCode);
  if (existing) {
    existing.share_clicks += 1;
    existing.affiliate_clicks = (existing.affiliate_clicks || 0) + 1;
  }

  const sb = getSupabaseConfig();
  if (sb.configured) {
    try {
      await Promise.allSettled([
        fetch(`${sb.url}/rest/v1/rpc/increment_share_click`, {
          method: "POST",
          headers: buildHeaders(sb.anon, true),
          body: JSON.stringify({ p_share_code: params.shareCode }),
        }),
        insertSupabaseRow(sb, "affiliate_clicks", {
          id: entry.id,
          share_code: entry.share_code,
          provider: entry.provider,
          source: entry.source,
          route: entry.route,
          target_url: entry.target_url,
          visitor_id: entry.visitor_id || "",
          ip_hash: entry.ip_hash || "",
          country_code: entry.country_code || "",
          user_city: entry.user_city || "",
          user_region: entry.user_region || "",
          device_type: entry.device_type || "",
        }),
      ]);
    } catch {
      // Non-fatal
    }
  }

  return clickId;
}

export async function recordSearchTypeEvent(
  payload: SearchTypeEventPayload & {
    ipHash?: string;
    countryCode?: string;
    userCity?: string;
    userRegion?: string;
    deviceType?: string;
  }
): Promise<SearchTypeEventRecord> {
  const event: SearchTypeEventRecord = {
    id: crypto.randomUUID(),
    session_id: (payload.sessionId || "web").slice(0, 64),
    visitor_id: (payload.visitorId || "").slice(0, 64),
    ip_hash: (payload.ipHash || "").slice(0, 64),
    event_type: payload.eventType,
    input_slot: payload.inputSlot,
    raw_query: (payload.rawQuery || "").trim().slice(0, 100),
    matched_count: Math.max(0, Number(payload.matchedCount || 0)),
    selected_code: (payload.selectedCode || "").trim().slice(0, 32),
    selected_label: (payload.selectedLabel || "").trim().slice(0, 120),
    lang: payload.lang === "en" ? "en" : "th",
    country_code: (payload.countryCode || "").slice(0, 8),
    user_city: (payload.userCity || "").slice(0, 80),
    user_region: (payload.userRegion || "").slice(0, 64),
    device_type: (payload.deviceType || "").slice(0, 24),
    page_path: (payload.pagePath || "/").slice(0, 120),
    created_at: new Date().toISOString(),
  };

  localTypeEvents.push(event);
  if (localTypeEvents.length > 1000) localTypeEvents.shift();

  const sb = getSupabaseConfig();
  if (sb.configured) {
    try {
      await insertSupabaseRow(sb, "search_type_events", {
        id: event.id,
        session_id: event.session_id,
        visitor_id: event.visitor_id,
        ip_hash: event.ip_hash,
        event_type: event.event_type,
        input_slot: event.input_slot,
        raw_query: event.raw_query,
        matched_count: event.matched_count,
        selected_code: event.selected_code,
        selected_label: event.selected_label,
        lang: event.lang,
        country_code: event.country_code,
        user_city: event.user_city,
        user_region: event.user_region,
        device_type: event.device_type,
        page_path: event.page_path,
      });
    } catch {
      // Non-fatal: local store already captured event
    }
  }

  return event;
}

export function getRecentClickLogs(limit = 20): AffiliateClickLog[] {
  return localClickLogs.slice(-limit).reverse();
}

export async function getSearchAnalyticsSnapshot(limit = 30): Promise<{
  storage: "supabase" | "localhost-memory";
  recentSearches: Array<Record<string, unknown>>;
  recentTypeEvents: Array<Record<string, unknown>>;
  recentClicks: Array<Record<string, unknown>>;
}> {
  const sb = getSupabaseConfig();
  if (!sb.configured) {
    return {
      storage: "localhost-memory",
      recentSearches: localSearchLogs.slice(-limit).reverse() as unknown as Array<Record<string, unknown>>,
      recentTypeEvents: localTypeEvents.slice(-limit).reverse() as unknown as Array<Record<string, unknown>>,
      recentClicks: localClickLogs.slice(-limit).reverse() as unknown as Array<Record<string, unknown>>,
    };
  }

  try {
    const [sResp, tResp, cResp] = await Promise.all([
      fetch(
        `${sb.url}/rest/v1/search_logs?select=*&order=created_at.desc&limit=${limit}`,
        { headers: buildHeaders(sb.key) }
      ),
      fetch(
        `${sb.url}/rest/v1/search_type_events?select=*&order=created_at.desc&limit=${limit}`,
        { headers: buildHeaders(sb.key) }
      ),
      fetch(
        `${sb.url}/rest/v1/affiliate_clicks?select=*&order=created_at.desc&limit=${limit}`,
        { headers: buildHeaders(sb.key) }
      ),
    ]);

    const recentSearches = sResp.ok ? ((await sResp.json()) as Array<Record<string, unknown>>) : [];
    const recentTypeEvents = tResp.ok ? ((await tResp.json()) as Array<Record<string, unknown>>) : [];
    const recentClicks = cResp.ok ? ((await cResp.json()) as Array<Record<string, unknown>>) : [];

    return {
      storage: "supabase",
      recentSearches,
      recentTypeEvents,
      recentClicks,
    };
  } catch {
    return {
      storage: "localhost-memory",
      recentSearches: localSearchLogs.slice(-limit).reverse() as unknown as Array<Record<string, unknown>>,
      recentTypeEvents: localTypeEvents.slice(-limit).reverse() as unknown as Array<Record<string, unknown>>,
      recentClicks: localClickLogs.slice(-limit).reverse() as unknown as Array<Record<string, unknown>>,
    };
  }
}
