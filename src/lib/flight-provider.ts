import { cleanAirlineDisplay } from "./catalog";
import { convertCurrency, getMinSaneFare } from "./currency";
import { getLiveOrFallbackFxRates } from "./fx-rates";
import { scrapeGoogleFlightsFallbackBatch } from "./google-flights-browser";
import { formatThaiShortDateCe } from "./i18n";
import {
  type CachedTravelpayoutsTicket,
  getOrFetchMonthlyTickets,
} from "./monthly-fare-cache";
import { getServerCatalogBundle } from "./server-catalog";
import type {
  AirportInfo,
  CurrencyCode,
  FlightResultItem,
  LangCode,
  RouteScanSpec,
  SmartPlusDays,
  StopFilter,
  TripType,
} from "./types";
import {
  buildAviasalesSearchUrl,
  buildGoogleFlightsUrl,
  buildSkyscannerUrl,
} from "./urls";
import { addDaysIso } from "./validation";

export interface ProviderProgressEvent {
  completed: number;
  total: number;
  activeText: string;
  doneText: string;
  item?: FlightResultItem;
}

function getDistanceKm(a?: AirportInfo, b?: AirportInfo): number {
  if (!a || !b || (!a.lat && !a.lon) || (!b.lat && !b.lon)) return 2800;
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Known direct connections from Thailand (for realistic Demo Mode simulation)
const DIRECT_FROM_THAILAND = new Set([
  "NRT", "HND", "KIX", "FUK", "CTS", "NGO", "OKA",
  "ICN", "GMP", "PUS", "CJU",
  "TPE", "TSA", "KHH",
  "SIN", "HKG", "MFM", "KUL", "PEN", "BKI", "LGK",
  "SGN", "HAN", "DAD", "CXR", "PQC",
  "CGK", "DPS", "MNL", "CEB", "CRK",
  "VTE", "LPQ", "PNH", "SAI", "RGN", "MDL",
  "PVG", "PEK", "PKX", "CAN", "SZX", "CTU", "TFU", "KMG", "HGH", "XIY", "XMN", "CSX",
  "DEL", "BOM", "BLR", "MAA", "CCU", "HYD",
  "DXB", "AUH", "DOH", "MCT", "IST",
  "LHR", "LGW", "CDG", "FRA", "MUC", "ZRH", "VIE", "AMS", "FCO", "MXP", "CPH", "ARN", "OSL", "HEL",
  "SYD", "MEL", "PER", "BNE", "AKL", "YVR",
  "BKK", "DMK", "CNX", "HKT", "HDY", "KBV", "USM", "CEI", "UTP",
]);

function pickCarrierForRoute(
  orig: string,
  dest: string,
  distKm: number,
  seed: number,
  airports: Record<string, AirportInfo>
): { carrier: string; timesOut: string; timesRet: string; isLcc: boolean } {
  const cc = airports[dest]?.country_code || "";
  if (orig === "DMK" && ["NRT", "KIX", "CTS", "FUK", "ICN", "TPE", "PVG"].includes(dest)) {
    return {
      carrier: "Thai AirAsia X",
      timesOut: "23:55 – 08:00 (+1)",
      timesRet: "09:15 – 14:40",
      isLcc: true,
    };
  }
  if (orig === "DMK" && distKm < 3200) {
    const lccs = ["Thai AirAsia", "Thai Lion Air", "Nok Air", "Thai Vietjet Air"];
    return {
      carrier: lccs[seed % lccs.length],
      timesOut: "07:35 – 11:20",
      timesRet: "13:10 – 15:05",
      isLcc: true,
    };
  }
  const byCountry: Record<string, string[]> = {
    JP: ["Thai Airways", "ANA", "Japan Airlines", "ZIPAIR"],
    KR: ["Thai Airways", "Korean Air", "Asiana Airlines", "Jeju Air"],
    TW: ["EVA Air", "China Airlines", "STARLUX Airlines", "Thai Airways"],
    SG: ["Singapore Airlines", "Thai Airways", "Scoot"],
    HK: ["Cathay Pacific", "HK Express", "Thai Airways"],
    VN: ["Vietnam Airlines", "Thai AirAsia", "Vietjet Air"],
    CN: ["China Southern", "Air China", "China Eastern", "Spring Airlines"],
    FR: ["Thai Airways", "Air France", "Qatar Airways"],
    GB: ["Thai Airways", "British Airways", "EVA Air"],
    DE: ["Thai Airways", "Lufthansa", "Qatar Airways"],
    AE: ["Emirates", "Etihad Airways"],
    QA: ["Qatar Airways"],
    AU: ["Thai Airways", "Qantas", "Jetstar"],
  };
  const pool = byCountry[cc] || (distKm < 3200 ? ["Thai Airways", "Bangkok Airways", "AirAsia"] : ["Thai Airways", "Qatar Airways", "Emirates", "Singapore Airlines"]);
  const carrier = pool[seed % pool.length];
  const isLcc = /airasia|lion|vietjet|scoot|peach|zipair|jeju|spring|hk express|jetstar|nok/i.test(carrier);
  if (distKm > 6500) {
    return {
      carrier,
      timesOut: "00:40 – 07:25",
      timesRet: "13:30 – 05:45 (+1)",
      isLcc,
    };
  }
  return {
    carrier,
    timesOut: seed % 2 === 0 ? "09:45 – 14:15" : "14:25 – 22:05",
    timesRet: seed % 2 === 0 ? "15:50 – 20:10" : "00:20 – 05:25",
    isLcc,
  };
}

type TravelpayoutsTicket = CachedTravelpayoutsTicket;

const KNOWN_AIRLINE_NAMES: Record<string, string> = {
  "9G": "Sun PhuQuoc Airways",
  NH: "All Nippon Airways",
  JL: "Japan Airlines",
  TG: "Thai Airways",
  PG: "Bangkok Airways",
  FD: "Thai AirAsia",
  XJ: "Thai AirAsia X",
  SL: "Thai Lion Air",
  DD: "Nok Air",
  VZ: "Thai Vietjet Air",
  VJ: "Vietjet Air",
  VN: "Vietnam Airlines",
  VU: "Vietravel Airlines",
  TW: "T'way Air",
  YP: "Air Premia",
  CA: "Air China",
  JX: "STARLUX Airlines",
  BR: "EVA Air",
  CI: "China Airlines",
  CX: "Cathay Pacific",
  UO: "HK Express",
  SQ: "Singapore Airlines",
  TR: "Scoot",
  KE: "Korean Air",
  OZ: "Asiana Airlines",
  "7C": "Jeju Air",
  ZG: "ZIPAIR Tokyo",
  MM: "Peach Aviation",
};

function toReadableAirlineTitle(raw: string): string {
  const trimmed = raw.trim();
  if (/^thai$/i.test(trimmed)) return "Thai Airways";
  const upperWords = new Set(["ana", "jal", "eva", "klm", "hk", "starlux", "zipair"]);
  return trimmed
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      const low = w.toLowerCase();
      if (upperWords.has(low)) return low === "starlux" ? "STARLUX" : low === "zipair" ? "ZIPAIR" : w.toUpperCase();
      if (low === "airasia") return "AirAsia";
      if (low === "tway" || low === "t'way") return "T'way";
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(" ");
}

function buildReverseAirlineMap(airlineIataMap: Record<string, string>): Map<string, string> {
  const rev = new Map<string, string>();
  for (const [name, iata] of Object.entries(airlineIataMap || {})) {
    const code = (iata || "").trim().toUpperCase();
    if (!code) continue;
    const formatted = toReadableAirlineTitle(name);
    const existing = rev.get(code);
    if (!existing || formatted.length > existing.length) {
      rev.set(code, formatted);
    }
  }
  for (const [code, label] of Object.entries(KNOWN_AIRLINE_NAMES)) {
    rev.set(code, label);
  }
  return rev;
}

function resolveAirlineDisplay(rawCodeOrName: string, revMap: Map<string, string>): string {
  const raw = (rawCodeOrName || "").trim();
  if (!raw) return "Multiple Airlines";
  const upper = raw.toUpperCase();
  if (/^[A-Z0-9]{2}$/.test(upper)) {
    const fullName = revMap.get(upper);
    return fullName ? `${fullName} (${upper})` : upper;
  }
  return cleanAirlineDisplay(raw);
}

function formatDurationText(durationMin: number, lang: LangCode): string {
  const mins = Math.max(1, Math.round(durationMin));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (lang === "th") {
    if (h > 0 && m > 0) return `${h}ชม. ${m}น.`;
    if (h > 0) return `${h}ชม.`;
    return `${m}น.`;
  }
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function estimateDurationMinutes(distKm: number, stopsCount: number): number {
  const safeDist = Number.isFinite(distKm) && distKm > 0 ? distKm : 2500;
  const rawMin = (safeDist / 780) * 60 + 35 + Math.max(0, stopsCount) * 115;
  return Math.max(45, Math.round(rawMin / 5) * 5);
}

function formatTravelpayoutsSchedule(params: {
  isoDeparture: string;
  durationMin?: number;
  lang: LangCode;
  airTimeOnly?: boolean;
}): string {
  const { isoDeparture, durationMin, lang, airTimeOnly } = params;
  if (!isoDeparture || isoDeparture.length < 16) return "";
  const depStr = isoDeparture.slice(11, 16);
  if (!durationMin || durationMin <= 0) return depStr;
  const durStr = formatDurationText(durationMin, lang);
  if (airTimeOnly) {
    if (lang === "th") return `${depStr} • บิน ${durStr}`;
    if (lang === "de") return `${depStr} • ${durStr} Flugzeit`;
    return `${depStr} • ${durStr} flight`;
  }
  return `${depStr} • ${durStr}`;
}

async function fetchTravelpayoutsPrices(params: {
  token: string;
  origin: string;
  destination: string;
  depPeriod: string; // YYYY-MM or YYYY-MM-DD
  retPeriod?: string | null; // YYYY-MM or YYYY-MM-DD
  directOnly: boolean;
  currency: CurrencyCode;
  limit?: number;
}): Promise<TravelpayoutsTicket[]> {
  const qs = new URLSearchParams({
    origin: params.origin,
    destination: params.destination,
    departure_at: params.depPeriod,
    currency: params.currency.toLowerCase(),
    sorting: "price",
    direct: params.directOnly ? "true" : "false",
    limit: String(params.limit ?? 100),
    one_way: params.retPeriod ? "false" : "true",
    token: params.token,
  });
  if (params.retPeriod) {
    qs.set("return_at", params.retPeriod);
  }
  const url = `https://api.travelpayouts.com/aviasales/v3/prices_for_dates?${qs.toString()}`;
  const resp = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8000),
  });
  if (!resp.ok) {
    throw new Error(`Travelpayouts HTTP ${resp.status}`);
  }
  const json = (await resp.json()) as { success?: boolean; data?: TravelpayoutsTicket[] };
  if (!json.success || !Array.isArray(json.data)) return [];
  return json.data;
}

async function fetchTravelpayoutsMonthlyWithCache(params: {
  token: string;
  origin: string;
  destination: string;
  depMonth: string;
  retMonth?: string | null;
  directOnly: boolean;
  currency: CurrencyCode;
}): Promise<TravelpayoutsTicket[]> {
  const { tickets } = await getOrFetchMonthlyTickets({
    origin: params.origin,
    destination: params.destination,
    depMonth: params.depMonth,
    retMonth: params.retMonth,
    directOnly: params.directOnly,
    currency: params.currency,
    fetcher: () =>
      fetchTravelpayoutsPrices({
        token: params.token,
        origin: params.origin,
        destination: params.destination,
        depPeriod: params.depMonth,
        retPeriod: params.retMonth,
        directOnly: params.directOnly,
        currency: params.currency,
        limit: 100,
      }),
  });
  return tickets;
}

type SubrequestQueryMode = "exact_all" | "exact_merged_bkk" | "monthly_merged_bkk";

function getEffectiveQueryOrigins(origins: string[], mergeBkkDmk: boolean): string[] {
  const normalized = origins.map((o) => o.trim().toUpperCase()).filter(Boolean);
  if (!mergeBkkDmk) return normalized;
  // Travelpayouts resolves origin=BKK as Bangkok Metro (covering both BKK Suvarnabhumi & DMK Don Mueang)
  if (normalized.includes("BKK") && normalized.includes("DMK")) {
    return normalized.filter((o) => o !== "DMK");
  }
  return normalized;
}

export function chooseSubrequestQueryMode(
  specs: RouteScanSpec[],
  tripType: TripType,
  plusDays: SmartPlusDays,
  maxSubrequests = 42
): { mode: SubrequestQueryMode; estimatedCalls: number } {
  const dayCount = Number(plusDays) + 1;
  let exactAll = 0;
  let exactMerged = 0;
  let monthlyMerged = 0;

  for (const spec of specs) {
    const mergedOrigins = getEffectiveQueryOrigins(spec.origins, true);
    exactAll += spec.origins.length * dayCount;
    exactMerged += mergedOrigins.length * dayCount;

    const monthPairs = new Set<string>();
    for (let off = 0; off <= plusDays; off++) {
      const dDepM = addDaysIso(spec.depDate, off).slice(0, 7);
      const dRetM =
        tripType === "Round-trip" && spec.retDate
          ? addDaysIso(spec.retDate, off).slice(0, 7)
          : "";
      monthPairs.add(`${dDepM}|${dRetM}`);
    }
    monthlyMerged += mergedOrigins.length * monthPairs.size;
  }

  if (exactAll <= maxSubrequests) {
    return { mode: "exact_all", estimatedCalls: exactAll };
  }
  if (exactMerged <= maxSubrequests) {
    return { mode: "exact_merged_bkk", estimatedCalls: exactMerged };
  }
  return { mode: "monthly_merged_bkk", estimatedCalls: monthlyMerged };
}

async function evaluateSpecViaTravelpayouts(params: {
  token: string;
  marker: string;
  spec: RouteScanSpec;
  tripType: TripType;
  stopFilter: StopFilter;
  plusDays: SmartPlusDays;
  adults: number;
  children: number;
  currency: CurrencyCode;
  lang: LangCode;
  airports: Record<string, AirportInfo>;
  reverseAirlineMap: Map<string, string>;
  queryMode?: SubrequestQueryMode;
}): Promise<FlightResultItem> {
  const {
    spec,
    tripType,
    stopFilter,
    plusDays,
    adults,
    children,
    currency,
    lang,
    airports,
    reverseAirlineMap,
    token,
    marker,
    queryMode = "exact_all",
  } = params;
  const directOnly = stopFilter === "Direct Flight Only (Nonstop)";
  const transitOnly = stopFilter === "Transit / Connecting Flights";
  const maxOneStop = stopFilter === "Up to 1 Stop";
  const minSaneFare = getMinSaneFare(currency);
  const destInfo = airports[spec.destIata];

  type Candidate = {
    origin: string;
    depDate: string;
    retDate: string | null;
    dayOffset: number;
    outboundPrice: number;
    returnPrice: number;
    bundledPrice: number;
    refPrice: number;
    stopsCount: number;
    outboundAirline: string;
    returnAirline: string;
    timesOut: string;
    timesRet: string;
    ticketLink: string | null;
  };

  // Respect Cloudflare Workers' 50-subrequest limit across multi-country scans:
  // - exact_all: exact YYYY-MM-DD per (origin, offset)
  // - exact_merged_bkk: exact YYYY-MM-DD with BKK+DMK deduplicated into Bangkok city code BKK
  // - monthly_merged_bkk: YYYY-MM monthly batching when 2 countries + +2..+3 days exceed 42 exact calls
  const allowedOrigins = new Set(spec.origins.map((o) => o.trim().toUpperCase()));
  const queryOrigins = getEffectiveQueryOrigins(
    spec.origins,
    queryMode !== "exact_all"
  );

  const dateTargets: Array<{ offset: number; dDep: string; dRet: string | null }> = [];
  for (let offset = 0; offset <= plusDays; offset++) {
    const dDep = addDaysIso(spec.depDate, offset);
    const dRet =
      tripType === "Round-trip" && spec.retDate ? addDaysIso(spec.retDate, offset) : null;
    dateTargets.push({ offset, dDep, dRet });
  }

  const fetchJobs: Array<{
    orig: string;
    depPeriod: string;
    retPeriod: string | null;
    targets: Array<{ offset: number; dDep: string; dRet: string | null }>;
  }> = [];

  for (const orig of queryOrigins) {
    const monthMap = new Map<
      string,
      {
        depPeriod: string;
        retPeriod: string | null;
        targets: Array<{ offset: number; dDep: string; dRet: string | null }>;
      }
    >();
    for (const dt of dateTargets) {
      const depM = dt.dDep.slice(0, 7);
      const retM = dt.dRet ? dt.dRet.slice(0, 7) : null;
      const key = `${depM}|${retM || ""}`;
      let group = monthMap.get(key);
      if (!group) {
        group = { depPeriod: depM, retPeriod: retM, targets: [] };
        monthMap.set(key, group);
      }
      group.targets.push(dt);
    }
    for (const group of monthMap.values()) {
      fetchJobs.push({
        orig,
        depPeriod: group.depPeriod,
        retPeriod: group.retPeriod,
        targets: group.targets,
      });
    }
  }

  let best: Candidate | null = null;
  let hadAnyDirectMiss = false;

  const allowSplitPairing = tripType === "Round-trip" && fetchJobs.length <= 4;

  const fetchedBatches = await Promise.all(
    fetchJobs.map(async (job) => {
      try {
        const [bundledRowsInitial, oneWayOutRows, oneWayRetRows] = await Promise.all([
          fetchTravelpayoutsMonthlyWithCache({
            token,
            origin: job.orig,
            destination: spec.destIata,
            depMonth: job.depPeriod,
            retMonth: job.retPeriod,
            directOnly,
            currency,
          }),
          allowSplitPairing && job.retPeriod
            ? fetchTravelpayoutsMonthlyWithCache({
                token,
                origin: job.orig,
                destination: spec.destIata,
                depMonth: job.depPeriod,
                retMonth: null,
                directOnly,
                currency,
              }).catch(() => [] as TravelpayoutsTicket[])
            : Promise.resolve([] as TravelpayoutsTicket[]),
          allowSplitPairing && job.retPeriod
            ? fetchTravelpayoutsMonthlyWithCache({
                token,
                origin: spec.destIata,
                destination: job.orig,
                depMonth: job.retPeriod,
                retMonth: null,
                directOnly,
                currency,
              }).catch(() => [] as TravelpayoutsTicket[])
            : Promise.resolve([] as TravelpayoutsTicket[]),
        ]);

        let rows = bundledRowsInitial;

        // If exact mode has dates missing from the monthly top-100, check exact date fallback
        if (queryMode !== "monthly_merged_bkk") {
          const missedTargets = job.targets.filter(
            (t) =>
              !rows.some(
                (tk) =>
                  (tk.departure_at || "").startsWith(t.dDep) &&
                  (!t.dRet || (tk.return_at || "").startsWith(t.dRet))
              )
          );
          if (missedTargets.length > 0 && missedTargets.length <= 3) {
            const extraBatches = await Promise.all(
              missedTargets.map((t) =>
                fetchTravelpayoutsPrices({
                  token,
                  origin: job.orig,
                  destination: spec.destIata,
                  depPeriod: t.dDep,
                  retPeriod: t.dRet,
                  directOnly,
                  currency,
                  limit: 40,
                }).catch(() => [] as TravelpayoutsTicket[])
              )
            );
            rows = [...rows, ...extraBatches.flat()];
          }
        }

        return { job, rows, oneWayOutRows, oneWayRetRows };
      } catch {
        return {
          job,
          rows: [] as TravelpayoutsTicket[],
          oneWayOutRows: [] as TravelpayoutsTicket[],
          oneWayRetRows: [] as TravelpayoutsTicket[],
        };
      }
    })
  );

  for (const { job, rows, oneWayOutRows, oneWayRetRows } of fetchedBatches) {
    const filterByStop = (list: TravelpayoutsTicket[]) =>
      list.filter((t) => {
        const maxStops = Math.max(t.transfers || 0, t.return_transfers || 0);
        if (directOnly) return maxStops === 0;
        if (maxOneStop) return maxStops <= 1;
        if (transitOnly) return maxStops >= 1;
        return true;
      });

    const stopFiltered = filterByStop(rows);
    const outOneWayFiltered = filterByStop(oneWayOutRows);
    const retOneWayFiltered = filterByStop(oneWayRetRows);

    if (stopFiltered.length === 0 && directOnly) {
      hadAnyDirectMiss = true;
    }

    for (const target of job.targets) {
      const dateMatched = stopFiltered.filter((tk) => {
        const depOk = (tk.departure_at || "").startsWith(target.dDep);
        if (!depOk) return false;
        if (target.dRet) {
          return (tk.return_at || "").startsWith(target.dRet);
        }
        return true;
      });

      let bestBundledPriceForTarget = 0;

      for (const tk of dateMatched) {
        const actualOrigin = (tk.origin_airport || job.orig).trim().toUpperCase();
        if (allowedOrigins.size > 0 && !allowedOrigins.has(actualOrigin)) {
          continue;
        }
        const price = Math.round(tk.price);
        if (price <= minSaneFare) continue;
        if (bestBundledPriceForTarget === 0 || price < bestBundledPriceForTarget) {
          bestBundledPriceForTarget = price;
        }
        const stopsCount = Math.max(tk.transfers || 0, tk.return_transfers || 0);
        const outP = tripType === "Round-trip" ? Math.round(price * 0.53) : price;
        const retP = tripType === "Round-trip" ? Math.round(price * 0.56) : 0;
        if (!best || price < best.refPrice) {
          const isConnecting = stopsCount > 0;
          const distKm = getDistanceKm(airports[actualOrigin], airports[spec.destIata]);
          const outStops = tk.transfers || 0;
          const retStops = tk.return_transfers || 0;
          const outDuration =
            tk.duration_to && tk.duration_to > 0
              ? tk.duration_to
              : tk.duration && tk.duration > 0
                ? tripType === "One-way"
                  ? tk.duration
                  : tk.duration_back && tk.duration_back > 0
                    ? Math.max(60, tk.duration - tk.duration_back)
                    : Math.round(tk.duration / 2)
                : estimateDurationMinutes(distKm, outStops);
          const retDuration =
            tk.duration_back && tk.duration_back > 0
              ? tk.duration_back
              : tk.duration && tk.duration > 0
                ? Math.max(60, tk.duration - outDuration)
                : estimateDurationMinutes(distKm, retStops);
          const carrierName = resolveAirlineDisplay(tk.airline || "Multiple Airlines", reverseAirlineMap);
          best = {
            origin: actualOrigin,
            depDate: target.dDep,
            retDate: target.dRet,
            dayOffset: target.offset,
            outboundPrice: outP,
            returnPrice: retP,
            bundledPrice: price,
            refPrice: price,
            stopsCount,
            outboundAirline: carrierName,
            returnAirline: carrierName,
            timesOut:
              formatTravelpayoutsSchedule({
                isoDeparture: tk.departure_at,
                durationMin: outDuration,
                lang,
                airTimeOnly: tripType === "Round-trip" && isConnecting,
              }) || "Check schedule",
            timesRet: tk.return_at
              ? formatTravelpayoutsSchedule({
                  isoDeparture: tk.return_at,
                  durationMin: retDuration,
                  lang,
                  airTimeOnly: isConnecting,
                })
              : "",
            ticketLink: tk.link || null,
          };
        }
      }

      // Split-Ticket Pairing: Compare cheapest independent One-Way Outbound + One-Way Return (any airline!)
      if (allowSplitPairing && target.dRet) {
        const outMatches = outOneWayFiltered
          .filter((tk) => {
            const actOrig = (tk.origin_airport || job.orig).trim().toUpperCase();
            return (
              (tk.departure_at || "").startsWith(target.dDep) &&
              Math.round(tk.price) >= minSaneFare &&
              (allowedOrigins.size === 0 || allowedOrigins.has(actOrig))
            );
          })
          .sort((a, b) => a.price - b.price);

        const retMatches = retOneWayFiltered
          .filter((tk) => (tk.departure_at || "").startsWith(target.dRet!) && Math.round(tk.price) >= minSaneFare)
          .sort((a, b) => a.price - b.price);

        const bestOut = outMatches[0];
        const bestRet = retMatches[0];
        if (bestOut && bestRet) {
          const outPrice = Math.round(bestOut.price);
          const retPrice = Math.round(bestRet.price);
          const splitTotal = outPrice + retPrice;
          if (!best || splitTotal < best.refPrice) {
            const actualOrigin = (bestOut.origin_airport || job.orig).trim().toUpperCase();
            const distKm = getDistanceKm(airports[actualOrigin], airports[spec.destIata]);
            const outStops = bestOut.transfers || 0;
            const retStops = bestRet.transfers || 0;
            const stopsCount = Math.max(outStops, retStops);
            const outDur =
              bestOut.duration && bestOut.duration > 0
                ? bestOut.duration
                : estimateDurationMinutes(distKm, outStops);
            const retDur =
              bestRet.duration && bestRet.duration > 0
                ? bestRet.duration
                : estimateDurationMinutes(distKm, retStops);

            best = {
              origin: actualOrigin,
              depDate: target.dDep,
              retDate: target.dRet,
              dayOffset: target.offset,
              outboundPrice: outPrice,
              returnPrice: retPrice,
              bundledPrice: bestBundledPriceForTarget || splitTotal,
              refPrice: splitTotal,
              stopsCount,
              outboundAirline: resolveAirlineDisplay(bestOut.airline || "Multiple Airlines", reverseAirlineMap),
              returnAirline: resolveAirlineDisplay(bestRet.airline || "Multiple Airlines", reverseAirlineMap),
              timesOut:
                formatTravelpayoutsSchedule({
                  isoDeparture: bestOut.departure_at,
                  durationMin: outDur,
                  lang,
                  airTimeOnly: outStops > 0,
                }) || "Check schedule",
              timesRet:
                formatTravelpayoutsSchedule({
                  isoDeparture: bestRet.departure_at,
                  durationMin: retDur,
                  lang,
                  airTimeOnly: retStops > 0,
                }) || "Check schedule",
              ticketLink: null,
            };
          }
        }
      }
    }
  }

  const chosenOrig = best?.origin || spec.origins[0] || "BKK";
  const finalDep = best?.depDate || spec.depDate;
  const finalRet = best?.retDate || spec.retDate;
  const gfUrl = buildGoogleFlightsUrl({
    depDate: finalDep,
    originCodes: spec.origins,
    destCodes: [spec.destIata],
    retDate: finalRet,
    currency,
    lang,
  });
  const skyUrl = buildSkyscannerUrl({
    origin: chosenOrig,
    destination: spec.destIata,
    depDate: finalDep,
    retDate: finalRet,
    tripType,
    adults,
    children,
    currency,
    directOnly,
  });
  const avUrl = buildAviasalesSearchUrl({
    origin: chosenOrig,
    destination: spec.destIata,
    depDate: finalDep,
    retDate: finalRet,
    adults,
    children,
    currency,
    lang,
    marker,
    ticketLink: best?.ticketLink || null,
  });

  if (!best) {
    return {
      route_uid: spec.routeUid,
      status: directOnly && hadAnyDirectMiss ? "No Direct Flight" : "No Direct Flight",
      origin: chosenOrig,
      dest_iata: spec.destIata,
      city_name: destInfo?.city || spec.destIata,
      airport_name: destInfo?.name || spec.destIata,
      country_name: destInfo?.country_name || "",
      trip_type: tripType,
      stop_filter: stopFilter,
      stops_label: directOnly ? "No Direct Flight" : "No Flights",
      stops_count: 0,
      dep_date: spec.depDate,
      ret_date: spec.retDate,
      day_offset: 0,
      outbound_price: 0,
      return_price: 0,
      separate_total: 0,
      bundled_price: 0,
      reference_price: null,
      family_total_price: null,
      currency,
      price_source: "Aviasales API",
      is_demo_data: false,
      outbound_airline: "-",
      outbound_times: "-",
      return_airline: "-",
      return_times: "-",
      bundled_airline: "-",
      bundled_times: "-",
      airline_summary: "-",
      times_summary: "-",
      same_price_count: 1,
      same_price_flights: [],
      google_flights_url: gfUrl,
      skyscanner_url: skyUrl,
      aviasales_url: avUrl,
      share_code: "",
    };
  }

  const totalPax = adults + children;
  const stopsLabel =
    best.stopsCount === 0
      ? "Direct (Nonstop)"
      : best.stopsCount === 1
        ? "Transit 1 stop"
        : `Transit ${best.stopsCount} stops`;

  const combinedAirlineLabel =
    best.outboundAirline === best.returnAirline
      ? best.outboundAirline
      : `${best.outboundAirline} + ${best.returnAirline}`;

  return {
    route_uid: spec.routeUid,
    status: "OK",
    origin: best.origin,
    dest_iata: spec.destIata,
    city_name: destInfo?.city || spec.destIata,
    airport_name: destInfo?.name || spec.destIata,
    country_name: destInfo?.country_name || "",
    trip_type: tripType,
    stop_filter: stopFilter,
    stops_label: stopsLabel,
    stops_count: best.stopsCount,
    dep_date: best.depDate,
    ret_date: best.retDate,
    day_offset: best.dayOffset,
    outbound_price: best.outboundPrice,
    return_price: best.returnPrice,
    separate_total: best.outboundPrice + best.returnPrice,
    bundled_price: best.bundledPrice,
    reference_price: best.refPrice,
    family_total_price: best.refPrice * totalPax,
    currency,
    price_source: "Aviasales API",
    is_demo_data: false,
    outbound_airline: best.outboundAirline,
    outbound_times: best.timesOut,
    return_airline: best.returnAirline,
    return_times: best.timesRet,
    bundled_airline: best.outboundAirline,
    bundled_times: best.timesOut,
    airline_summary: combinedAirlineLabel,
    times_summary: best.timesOut,
    same_price_count: 1,
    same_price_flights: [
      {
        airline: combinedAirlineLabel,
        times: best.timesOut,
        origin: best.origin,
        stopsLabel,
      },
    ],
    google_flights_url: gfUrl,
    skyscanner_url: skyUrl,
    aviasales_url: avUrl,
    share_code: "",
  };
}

function evaluateSpecDemo(params: {
  spec: RouteScanSpec;
  tripType: TripType;
  stopFilter: StopFilter;
  plusDays: SmartPlusDays;
  adults: number;
  children: number;
  currency: CurrencyCode;
  lang: LangCode;
  airports: Record<string, AirportInfo>;
  marker?: string;
  fxRates?: Record<CurrencyCode, number>;
}): FlightResultItem {
  const { spec, tripType, stopFilter, plusDays, adults, children, currency, lang, airports, marker, fxRates } =
    params;
  const directOnly = stopFilter === "Direct Flight Only (Nonstop)";
  const transitOnly = stopFilter === "Transit / Connecting Flights";
  const destInfo = airports[spec.destIata];

  const isThailandOrigin = spec.origins.some((o) => airports[o]?.country_code === "TH");
  const hasDirectRoute = isThailandOrigin ? DIRECT_FROM_THAILAND.has(spec.destIata) : true;

  if (directOnly && !hasDirectRoute) {
    const orig = spec.origins[0] || "BKK";
    return {
      route_uid: spec.routeUid,
      status: "No Direct Flight",
      origin: orig,
      dest_iata: spec.destIata,
      city_name: destInfo?.city || spec.destIata,
      airport_name: destInfo?.name || spec.destIata,
      country_name: destInfo?.country_name || "",
      trip_type: tripType,
      stop_filter: stopFilter,
      stops_label: "No Direct Flight",
      stops_count: 0,
      dep_date: spec.depDate,
      ret_date: spec.retDate,
      day_offset: 0,
      outbound_price: 0,
      return_price: 0,
      separate_total: 0,
      bundled_price: 0,
      reference_price: null,
      family_total_price: null,
      currency,
      price_source: "FareTarget Simulation",
      is_demo_data: true,
      outbound_airline: "-",
      outbound_times: "-",
      return_airline: "-",
      return_times: "-",
      bundled_airline: "-",
      bundled_times: "-",
      airline_summary: "-",
      times_summary: "-",
      same_price_count: 1,
      same_price_flights: [],
      google_flights_url: buildGoogleFlightsUrl({
        depDate: spec.depDate,
        originCodes: spec.origins,
        destCodes: [spec.destIata],
        retDate: spec.retDate,
        currency,
        lang,
      }),
      skyscanner_url: buildSkyscannerUrl({
        origin: orig,
        destination: spec.destIata,
        depDate: spec.depDate,
        retDate: spec.retDate,
        tripType,
        adults,
        children,
        currency,
        directOnly,
      }),
      aviasales_url: buildAviasalesSearchUrl({
        origin: orig,
        destination: spec.destIata,
        depDate: spec.depDate,
        retDate: spec.retDate,
        adults,
        children,
        currency,
        lang,
        marker,
      }),
      share_code: "",
    };
  }

  let bestScore: {
    orig: string;
    depDate: string;
    retDate: string | null;
    offset: number;
    outP: number;
    retP: number;
    bundledP: number;
    refP: number;
    stopsCount: number;
    carrier: string;
    timesOut: string;
    timesRet: string;
  } | null = null;

  for (let offset = 0; offset <= plusDays; offset++) {
    const dDep = addDaysIso(spec.depDate, offset);
    const dRet = tripType === "Round-trip" && spec.retDate ? addDaysIso(spec.retDate, offset) : null;

    for (const orig of spec.origins) {
      const origInfo = airports[orig];
      const distKm = getDistanceKm(origInfo, destInfo);
      const seed = hashSeed(`${orig}-${spec.destIata}-${dDep}-${stopFilter}`);
      const { carrier, timesOut, timesRet, isLcc } = pickCarrierForRoute(
        orig,
        spec.destIata,
        distKm,
        seed,
        airports
      );

      // Realistic base one-way THB fare derived from route distance + carrier type + date variance
      const basePerKm = isLcc ? 1.45 : distKm > 6000 ? 2.1 : 2.4;
      const hubDiscount = ["BKK", "DMK", "NRT", "KIX", "ICN", "SIN", "HKG", "TPE", "CDG", "LHR"].includes(
        spec.destIata
      )
        ? 0.88
        : 1.08;
      const dateFactor = 0.86 + ((seed % 28) / 100);
      const stopsCount = transitOnly || !hasDirectRoute ? 1 : 0;
      const stopFactor = stopsCount > 0 ? 0.84 : 1.0;

      const outP = Math.max(1190, Math.round((1250 + distKm * basePerKm) * hubDiscount * dateFactor * stopFactor));
      const retSeed = hashSeed(`${spec.destIata}-${orig}-${dRet || dDep}`);
      const retP =
        tripType === "Round-trip"
          ? Math.max(1290, Math.round(outP * (0.94 + ((retSeed % 26) / 100))))
          : 0;
      const separateTotal = outP + retP;

      // Full-service carriers often bundle RT cheaper than 2 one-ways; LCCs often equal or separate cheaper
      const bundledP =
        tripType === "Round-trip"
          ? isLcc
            ? Math.round(separateTotal * 0.99)
            : Math.round(separateTotal * 0.72)
          : outP;

      const refP = tripType === "Round-trip" ? Math.min(separateTotal, bundledP) : outP;

      if (!bestScore || refP < bestScore.refP) {
        bestScore = {
          orig,
          depDate: dDep,
          retDate: dRet,
          offset,
          outP,
          retP,
          bundledP,
          refP,
          stopsCount,
          carrier,
          timesOut,
          timesRet,
        };
      }
    }
  }

  const win = bestScore!;
  const totalPax = adults + children;
  const stopsLabel = win.stopsCount === 0 ? "Direct (Nonstop)" : "Transit 1 stop";
  const convertSim = (valThb: number) =>
    currency === "THB" ? valThb : (convertCurrency(valThb, "THB", currency, fxRates) ?? valThb);
  const convOutP = convertSim(win.outP);
  const convRetP = win.retP > 0 ? convertSim(win.retP) : 0;
  const convSepP = convOutP + convRetP;
  const convBundledP = convertSim(win.bundledP);
  const convRefP = tripType === "Round-trip" ? Math.min(convSepP, convBundledP) : convOutP;

  return {
    route_uid: spec.routeUid,
    status: "OK",
    origin: win.orig,
    dest_iata: spec.destIata,
    city_name: destInfo?.city || spec.destIata,
    airport_name: destInfo?.name || spec.destIata,
    country_name: destInfo?.country_name || "",
    trip_type: tripType,
    stop_filter: stopFilter,
    stops_label: stopsLabel,
    stops_count: win.stopsCount,
    dep_date: win.depDate,
    ret_date: win.retDate,
    day_offset: win.offset,
    outbound_price: convOutP,
    return_price: convRetP,
    separate_total: convSepP,
    bundled_price: convBundledP,
    reference_price: convRefP,
    family_total_price: convRefP * totalPax,
    currency,
    price_source: "FareTarget Simulation",
    is_demo_data: true,
    outbound_airline: win.carrier,
    outbound_times: win.timesOut,
    return_airline: win.carrier,
    return_times: win.timesRet,
    bundled_airline: win.carrier,
    bundled_times: win.timesOut,
    airline_summary: win.carrier,
    times_summary: win.timesOut,
    same_price_count: win.orig === "DMK" || win.stopsCount === 0 ? 1 : 2,
    same_price_flights: [
      {
        airline: win.carrier,
        times: win.timesOut,
        origin: win.orig,
        stopsLabel,
      },
    ],
    google_flights_url: buildGoogleFlightsUrl({
      depDate: win.depDate,
      originCodes: spec.origins,
      destCodes: [spec.destIata],
      retDate: win.retDate,
      currency,
      lang,
    }),
    skyscanner_url: buildSkyscannerUrl({
      origin: win.orig,
      destination: spec.destIata,
      depDate: win.depDate,
      retDate: win.retDate,
      tripType,
      adults,
      children,
      currency,
      directOnly,
    }),
    aviasales_url: buildAviasalesSearchUrl({
      origin: win.orig,
      destination: spec.destIata,
      depDate: win.depDate,
      retDate: win.retDate,
      adults,
      children,
      currency,
      lang,
      marker,
    }),
    share_code: "",
  };
}

export async function runConcurrentFlightSearch(params: {
  specs: RouteScanSpec[];
  tripType: TripType;
  stopFilter: StopFilter;
  plusDays: SmartPlusDays;
  adults: number;
  children: number;
  currency: CurrencyCode;
  lang: LangCode;
  forceDemo?: boolean;
  onProgress?: (ev: ProviderProgressEvent) => void;
}): Promise<{ results: FlightResultItem[]; provider: "travelpayouts" | "demo" }> {
  const bundle = getServerCatalogBundle();
  const reverseAirlineMap = buildReverseAirlineMap(bundle.airlineIataMap || {});
  const token = (process.env.TRAVELPAYOUTS_API_TOKEN || "").trim();
  const marker = (process.env.TRAVELPAYOUTS_MARKER || "").trim();
  const useLiveApi = Boolean(token) && !params.forceDemo;
  const needsFx = params.currency !== "THB" && !useLiveApi;
  const fxRates = needsFx ? (await getLiveOrFallbackFxRates()).rates : undefined;

  const total = params.specs.length;
  let completed = 0;
  const results: FlightResultItem[] = [];
  const { mode: queryMode } = chooseSubrequestQueryMode(
    params.specs,
    params.tripType,
    params.plusDays,
    42
  );

  // Process up to 4 destination specs concurrently without exceeding worker rate limits
  const concurrency = useLiveApi ? 4 : 6;
  let cursor = 0;

  async function worker() {
    while (cursor < params.specs.length) {
      const idx = cursor++;
      const spec = params.specs[idx];
      const destInfo = bundle.airports[spec.destIata];
      const cityLabel =
        params.lang === "th"
          ? destInfo?.th_name || destInfo?.th_city || destInfo?.city || spec.destIata
          : destInfo?.city || spec.destIata;

      const formattedScanDate = formatThaiShortDateCe(spec.depDate, params.lang);
      const activeText =
        params.lang === "th"
          ? `กำลังหาตั๋วไป ${cityLabel} (${spec.destIata}) วันที่ ${formattedScanDate}`
          : params.lang === "de"
            ? `Scanne Tarife nach ${cityLabel} (${spec.destIata}) für ${formattedScanDate}`
            : `Scanning fares to ${cityLabel} (${spec.destIata}) on ${formattedScanDate}`;

      params.onProgress?.({
        completed,
        total,
        activeText,
        doneText: "",
      });

      let item: FlightResultItem;
      if (useLiveApi) {
        try {
          item = await evaluateSpecViaTravelpayouts({
            token,
            marker,
            spec,
            tripType: params.tripType,
            stopFilter: params.stopFilter,
            plusDays: params.plusDays,
            adults: params.adults,
            children: params.children,
            currency: params.currency,
            lang: params.lang,
            airports: bundle.airports,
            reverseAirlineMap,
            queryMode,
          });
        } catch (err) {
          item = {
            ...evaluateSpecDemo({
              spec,
              tripType: params.tripType,
              stopFilter: params.stopFilter,
              plusDays: params.plusDays,
              adults: params.adults,
              children: params.children,
              currency: params.currency,
              lang: params.lang,
              airports: bundle.airports,
              marker,
              fxRates,
            }),
            status: "Failed",
            reference_price: null,
            family_total_price: null,
            error: err instanceof Error ? err.message : "API Error",
          };
        }
      } else {
        // Brief realistic delay on localhost so user sees the live radar animation & can test Cancel
        await new Promise((r) => setTimeout(r, 120));
        item = evaluateSpecDemo({
          spec,
          tripType: params.tripType,
          stopFilter: params.stopFilter,
          plusDays: params.plusDays,
          adults: params.adults,
          children: params.children,
          currency: params.currency,
          lang: params.lang,
          airports: bundle.airports,
          marker,
          fxRates,
        });
      }

      results.push(item);
      completed++;
      const doneText =
        item.status === "OK"
          ? params.lang === "th"
            ? `หาตั๋วไป ${cityLabel} (${spec.destIata}) สำเร็จ`
            : params.lang === "de"
              ? `Tarife nach ${cityLabel} (${spec.destIata}) gefunden`
              : `Found fares to ${cityLabel} (${spec.destIata})`
          : item.status === "No Direct Flight"
            ? params.lang === "th"
              ? `หาตั๋วไป ${cityLabel} (${spec.destIata}) ไม่พบเที่ยวบินตรง`
              : params.lang === "de"
                ? `Kein Direktflug nach ${cityLabel} (${spec.destIata})`
                : `No direct flights to ${cityLabel} (${spec.destIata})`
            : params.lang === "th"
              ? `หาตั๋วไป ${cityLabel} (${spec.destIata}) ไม่สำเร็จ`
              : params.lang === "de"
                ? `Scan fehlgeschlagen (${spec.destIata})`
                : `Failed ${spec.destIata}`;

      params.onProgress?.({
        completed,
        total,
        activeText,
        doneText,
        item,
      });
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, total)) }, worker));

  if (useLiveApi) {
    const missingSpecs = params.specs.filter((s) => {
      const found = results.find((r) => r.route_uid === s.routeUid);
      return found && found.reference_price === null;
    });

    if (missingSpecs.length > 0) {
      const fallbackActiveText =
        params.lang === "th"
          ? `กำลังเช็กราคาสดจาก Google Flights (${Math.min(missingSpecs.length, 3)} เส้นทาง)...`
          : params.lang === "de"
            ? `Prüfe Live-Tarife über Google Flights (${Math.min(missingSpecs.length, 3)} Strecken)...`
            : `Checking live Google Flights fares (${Math.min(missingSpecs.length, 3)} routes)...`;

      params.onProgress?.({
        completed,
        total,
        activeText: fallbackActiveText,
        doneText: "",
      });

      try {
        const gfMap = await scrapeGoogleFlightsFallbackBatch({
          specs: missingSpecs,
          tripType: params.tripType,
          stopFilter: params.stopFilter,
          currency: params.currency,
          lang: params.lang,
          maxRoutes: 3,
        });
        console.log("[GF-Browser] batch map:", JSON.stringify(gfMap));

        const gfFxRates =
          params.currency !== "THB" ? (await getLiveOrFallbackFxRates()).rates : undefined;
        const totalPax = params.adults + params.children;
        for (let i = 0; i < results.length; i++) {
          const item = results[i];
          const gf = gfMap[item.route_uid];
          if (!gf || gf.status !== "OK" || gf.priceThb === null) continue;

          const convertedPrice =
            params.currency === "THB"
              ? gf.priceThb
              : (convertCurrency(gf.priceThb, "THB", params.currency, gfFxRates) ?? gf.priceThb);
          const isRt = params.tripType === "Round-trip";
          const outP = isRt ? Math.round(convertedPrice / 2) : convertedPrice;
          const retP = isRt ? convertedPrice - outP : 0;

          const updated: FlightResultItem = {
            ...item,
            status: "OK",
            origin: gf.winningOrigin,
            stops_label: gf.stopsLabel,
            stops_count: gf.stopsCount,
            outbound_price: outP,
            return_price: retP,
            separate_total: convertedPrice,
            bundled_price: convertedPrice,
            reference_price: convertedPrice,
            family_total_price: convertedPrice * totalPax,
            currency: params.currency,
            price_source: "Google Flights (Browser Run)",
            is_demo_data: false,
            outbound_airline: gf.airline,
            return_airline: gf.airline,
            bundled_airline: gf.airline,
            airline_summary: gf.airline,
            outbound_times: gf.times,
            return_times: gf.times,
            bundled_times: gf.times,
            times_summary: gf.times,
            same_price_count: gf.samePriceCount,
            same_price_flights: gf.samePriceFlights,
            google_flights_url: gf.liveUrl,
            error: undefined,
          };
          results[i] = updated;

          params.onProgress?.({
            completed,
            total,
            activeText: fallbackActiveText,
            doneText:
              params.lang === "th"
                ? `ดึงราคาสดจาก Google Flights ไป ${updated.dest_iata} สำเร็จ`
                : params.lang === "de"
                  ? `Live-Tarif via Google Flights für ${updated.dest_iata} geladen`
                  : `Fetched live Google Flights fare to ${updated.dest_iata}`,
            item: updated,
          });
        }
      } catch (err) {
        console.warn("[google-flights-browser] fallback failed:", err);
      }
    }
  }

  results.sort((a, b) => {
    if (a.status === "OK" && b.status !== "OK") return -1;
    if (a.status !== "OK" && b.status === "OK") return 1;
    return (a.reference_price ?? 9_999_999) - (b.reference_price ?? 9_999_999);
  });

  return { results, provider: useLiveApi ? "travelpayouts" : "demo" };
}
