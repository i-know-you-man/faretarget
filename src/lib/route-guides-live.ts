import { getCachedValue, setCachedValue, withSingleflight } from "./cache";
import {
  convertCurrency,
  getMinSaneFare,
  normalizeCurrency,
  roundCleanFare,
} from "./currency";
import { getLiveOrFallbackFxRates } from "./fx-rates";
import {
  SEO_ROUTE_GUIDES,
  toStaticDynamicGuide,
  type DynamicSeoRouteGuide,
  type RoutePriceSource,
  type SeoRouteGuide,
} from "./seo-routes";
import type { CurrencyCode } from "./types";
import { getBangkokTodayIso } from "./validation";

const ROUTE_GUIDES_ALL_CACHE_PREFIX = "route_guides:all:v2:";
const ROUTE_GUIDE_SLUG_CACHE_PREFIX = "route_guides:slug:v2:";
const ROUTE_GUIDES_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

interface RouteLiveSpec {
  /** Travelpayouts origin code (e.g. BKK, FRA, MUC, ZRH, VIE) */
  tpOrigin?: string;
  /** Valid origin IATAs for filtering recent FareTarget scan history (defaults to ["BKK", "DMK"]) */
  originIatas?: string[];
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
  "frankfurt-bangkok": { tpOrigin: "FRA", originIatas: ["FRA"], tpDests: ["BKK"], iatas: ["BKK", "DMK"] },
  "muenchen-phuket": { tpOrigin: "MUC", originIatas: ["MUC"], tpDests: ["HKT"], iatas: ["HKT"] },
  "zuerich-bangkok": { tpOrigin: "ZRH", originIatas: ["ZRH"], tpDests: ["BKK"], iatas: ["BKK", "DMK"] },
  "wien-bangkok": { tpOrigin: "VIE", originIatas: ["VIE"], tpDests: ["BKK"], iatas: ["BKK", "DMK"] },
  "frankfurt-tokyo": { tpOrigin: "FRA", originIatas: ["FRA"], tpDests: ["TYO"], iatas: ["NRT", "HND"] },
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

function summarizeSamples(samples: FareSample[], currency: CurrencyCode): {
  medianFare: number | null;
  minSample: FareSample | null;
  hasTp: boolean;
  hasSb: boolean;
} {
  if (samples.length === 0) {
    return { medianFare: null, minSample: null, hasTp: false, hasSb: false };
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
    medianFare: roundCleanFare(medianRaw, currency),
    minSample: sorted[0],
    hasTp: sorted.some((s) => s.source === "travelpayouts"),
    hasSb: sorted.some((s) => s.source === "supabase"),
  };
}

async function fetchTravelpayoutsDestinationOffers(params: {
  token: string;
  origin: string;
  destination: string;
  currency: CurrencyCode;
  oneWay: boolean;
  todayIso: string;
}): Promise<FareSample[]> {
  const qs = new URLSearchParams({
    origin: params.origin,
    destination: params.destination,
    currency: params.currency.toLowerCase(),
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

    const minFare = getMinSaneFare(params.currency);
    const samples: FareSample[] = [];
    for (const row of json.data) {
      const price = Math.round(Number(row.price || 0));
      const depDate = (row.departure_at || "").slice(0, 10);
      const retDate = row.return_at ? row.return_at.slice(0, 10) : null;
      if (price < minFare || !depDate || depDate < params.todayIso) continue;
      if (!params.oneWay && !retDate) continue;

      samples.push({
        priceThb: price,
        originIata: (row.origin_airport || row.origin || params.origin).trim().toUpperCase(),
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
  origins: string[],
  currency: CurrencyCode,
  todayIso: string
): Promise<Map<string, FareSample[]>> {
  const byIata = new Map<string, FareSample[]>();
  const sbUrl = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const sbKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ""
  ).trim();
  if (!sbUrl || !sbKey || iatas.length === 0 || origins.length === 0) return byIata;

  const cutoffIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const headers: Record<string, string> = { apikey: sbKey };
  if (sbKey.startsWith("eyJ") && sbKey.split(".").length === 3) {
    headers.Authorization = `Bearer ${sbKey}`;
  }

  const query = new URLSearchParams({
    status: "eq.Priced",
    origin_iata: `in.(${origins.join(",")})`,
    dest_iata: `in.(${iatas.join(",")})`,
    dep_date: `gte.${todayIso}`,
    created_at: `gte.${cutoffIso}`,
    "search_logs.provider": "eq.travelpayouts",
    "search_logs.currency": `eq.${currency}`,
    select:
      "origin_iata,dest_iata,dep_date,ret_date,price_per_pax,bundled_price,airline_summary,search_logs!inner(provider,currency)",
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

    const minFare = getMinSaneFare(currency);
    for (const row of rows) {
      const destIata = (row.dest_iata || "").trim().toUpperCase();
      const depDate = (row.dep_date || "").slice(0, 10);
      if (!destIata || !depDate || depDate < todayIso) continue;
      const isRoundTrip = Boolean(row.ret_date);
      const rawPrice = isRoundTrip
        ? Number(row.bundled_price || row.price_per_pax || 0)
        : Number(row.price_per_pax || 0);
      const price = Math.round(rawPrice);
      if (price < minFare) continue;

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

function convertStaticFallbackGuide(
  base: SeoRouteGuide,
  currency: CurrencyCode,
  rates: Record<CurrencyCode, number>
): DynamicSeoRouteGuide {
  const staticGuide = toStaticDynamicGuide(base);
  if (currency === "THB") return staticGuide;
  const avgOw = roundCleanFare(convertCurrency(staticGuide.avgOneWayThb, "THB", currency, rates) ?? staticGuide.avgOneWayThb, currency);
  const avgRt = roundCleanFare(convertCurrency(staticGuide.avgRoundTripThb, "THB", currency, rates) ?? staticGuide.avgRoundTripThb, currency);
  return {
    ...staticGuide,
    currency,
    avgOneWayThb: avgOw,
    avgRoundTripThb: avgRt,
    baselineOneWayThb: avgOw,
    baselineRoundTripThb: avgRt,
  };
}

function buildDynamicGuide(
  base: SeoRouteGuide,
  rtSamples: FareSample[],
  owSamples: FareSample[],
  currency: CurrencyCode,
  rates: Record<CurrencyCode, number>,
  updatedAtIso: string
): DynamicSeoRouteGuide {
  const rtStats = summarizeSamples(rtSamples, currency);
  const owStats = summarizeSamples(owSamples, currency);
  const fallback = convertStaticFallbackGuide(base, currency, rates);

  const hasRt = rtStats.medianFare !== null;
  const hasOw = owStats.medianFare !== null;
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
    currency,
    avgRoundTripThb: rtStats.medianFare ?? fallback.avgRoundTripThb,
    avgOneWayThb: owStats.medianFare ?? fallback.avgOneWayThb,
    minRoundTripThb: rtStats.minSample ? roundCleanFare(rtStats.minSample.priceThb, currency) : null,
    minOneWayThb: owStats.minSample ? roundCleanFare(owStats.minSample.priceThb, currency) : null,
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

export function getCachedDynamicRouteGuidesSync(
  currency: CurrencyCode = "THB"
): DynamicSeoRouteGuide[] | null {
  const curr = normalizeCurrency(currency) || "THB";
  return getCachedValue<DynamicSeoRouteGuide[]>(`${ROUTE_GUIDES_ALL_CACHE_PREFIX}${curr}`);
}

/**
 * Fetches live round-trip market & recent scan statistics for all popular SEO route guides
 * keyed by native `currency` (`THB`, `EUR`, `CHF`, `USD`).
 */
export async function getDynamicRouteGuides(currency: CurrencyCode = "THB"): Promise<{
  guides: DynamicSeoRouteGuide[];
  cached: boolean;
}> {
  const curr = normalizeCurrency(currency) || "THB";
  const cacheKey = `${ROUTE_GUIDES_ALL_CACHE_PREFIX}${curr}`;
  const existing = getCachedValue<DynamicSeoRouteGuide[]>(cacheKey);
  if (existing) {
    return { guides: existing, cached: true };
  }

  const { data } = await withSingleflight(cacheKey, async () => {
    const todayIso = getBangkokTodayIso();
    const token = (process.env.TRAVELPAYOUTS_API_TOKEN || "").trim();
    const fxRates = curr === "THB" ? ({} as Record<CurrencyCode, number>) : (await getLiveOrFallbackFxRates()).rates;

    const uniqueTpPairs = new Map<string, { origin: string; dest: string }>();
    for (const g of SEO_ROUTE_GUIDES) {
      const spec = ROUTE_LIVE_SPECS[g.slug];
      if (!spec) continue;
      const origin = (spec.tpOrigin || "BKK").toUpperCase();
      for (const dest of spec.tpDests) {
        uniqueTpPairs.set(`${origin}|${dest}`, { origin, dest });
      }
    }

    const allIatas = Array.from(
      new Set(
        SEO_ROUTE_GUIDES.flatMap((g) => ROUTE_LIVE_SPECS[g.slug]?.iatas || [])
      )
    );
    const allOrigins = Array.from(
      new Set(
        SEO_ROUTE_GUIDES.flatMap((g) => ROUTE_LIVE_SPECS[g.slug]?.originIatas || ["BKK", "DMK"])
      )
    );

    const tpByPair = new Map<string, FareSample[]>();
    const [sbByIata] = await Promise.all([
      fetchRecentSupabaseOffers(allIatas, allOrigins, curr, todayIso),
      ...(token
        ? Array.from(uniqueTpPairs.entries()).map(async ([pairKey, pair]) => {
            const rows = await fetchTravelpayoutsDestinationOffers({
              token,
              origin: pair.origin,
              destination: pair.dest,
              currency: curr,
              oneWay: false,
              todayIso,
            });
            tpByPair.set(pairKey, rows);
          })
        : []),
    ]);

    const nowIso = new Date().toISOString();
    const enriched = SEO_ROUTE_GUIDES.map((base) => {
      const spec = ROUTE_LIVE_SPECS[base.slug];
      if (!spec) return convertStaticFallbackGuide(base, curr, fxRates);

      const tpOrigin = (spec.tpOrigin || "BKK").toUpperCase();
      const allowedOriginSet = new Set(spec.originIatas || ["BKK", "DMK"]);
      const rtSamples: FareSample[] = [];
      const owSamples: FareSample[] = [];

      for (const dest of spec.tpDests) {
        rtSamples.push(...(tpByPair.get(`${tpOrigin}|${dest}`) || []));
      }
      for (const iata of spec.iatas) {
        for (const s of sbByIata.get(iata) || []) {
          if (!allowedOriginSet.has(s.originIata)) continue;
          if (s.retDate) {
            rtSamples.push(s);
          } else {
            owSamples.push(s);
          }
        }
      }

      return buildDynamicGuide(base, rtSamples, owSamples, curr, fxRates, nowIso);
    });

    setCachedValue(cacheKey, enriched, ROUTE_GUIDES_TTL_MS);
    return enriched;
  });

  return { guides: data, cached: false };
}

/**
 * Fetches live One-Way and Round-Trip fare stats for a single route guide page (/flights/[slug]).
 * Uses only 2-8 upstream requests for that specific route, cached per currency.
 */
export async function getDynamicRouteGuideBySlug(
  slug: string,
  currency: CurrencyCode = "THB"
): Promise<DynamicSeoRouteGuide | null> {
  const base = SEO_ROUTE_GUIDES.find((g) => g.slug.toLowerCase() === slug.toLowerCase());
  if (!base) return null;

  const curr = normalizeCurrency(currency) || "THB";
  const slugKey = `${ROUTE_GUIDE_SLUG_CACHE_PREFIX}${base.slug}:${curr}`;
  const cachedSlug = getCachedValue<DynamicSeoRouteGuide>(slugKey);
  if (cachedSlug) return cachedSlug;

  const { data } = await withSingleflight(slugKey, async () => {
    const todayIso = getBangkokTodayIso();
    const token = (process.env.TRAVELPAYOUTS_API_TOKEN || "").trim();
    const fxRates = curr === "THB" ? ({} as Record<CurrencyCode, number>) : (await getLiveOrFallbackFxRates()).rates;
    const spec = ROUTE_LIVE_SPECS[base.slug] || { tpDests: [], iatas: [] };
    const tpOrigin = (spec.tpOrigin || "BKK").toUpperCase();
    const origins = spec.originIatas || ["BKK", "DMK"];

    const rtSamples: FareSample[] = [];
    const owSamples: FareSample[] = [];

    const [sbByIata] = await Promise.all([
      fetchRecentSupabaseOffers(spec.iatas, origins, curr, todayIso),
      ...(token
        ? spec.tpDests.flatMap((dest) => [
            fetchTravelpayoutsDestinationOffers({
              token,
              origin: tpOrigin,
              destination: dest,
              currency: curr,
              oneWay: false,
              todayIso,
            }).then((rows) => rtSamples.push(...rows)),
            fetchTravelpayoutsDestinationOffers({
              token,
              origin: tpOrigin,
              destination: dest,
              currency: curr,
              oneWay: true,
              todayIso,
            }).then((rows) => owSamples.push(...rows)),
          ])
        : []),
    ]);

    const allowedOriginSet = new Set(origins);
    for (const iata of spec.iatas) {
      for (const s of sbByIata.get(iata) || []) {
        if (!allowedOriginSet.has(s.originIata)) continue;
        if (s.retDate) {
          rtSamples.push(s);
        } else {
          owSamples.push(s);
        }
      }
    }

    const nowIso = new Date().toISOString();
    const enriched = buildDynamicGuide(base, rtSamples, owSamples, curr, fxRates, nowIso);
    setCachedValue(slugKey, enriched, ROUTE_GUIDES_TTL_MS);
    return enriched;
  });

  return data;
}
