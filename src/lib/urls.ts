import { getThaiCityName } from "./catalog";
import { FALLBACK_EXCHANGE_RATES, formatPrice } from "./currency";
import { formatThaiShortDateCe } from "./i18n";
import type {
  AirportInfo,
  CurrencyCode,
  FlightResultItem,
  LangCode,
  StopFilter,
  TripType,
} from "./types";

function pbVarint(val: number): number[] {
  const out: number[] = [];
  let v = val >>> 0;
  while (true) {
    const byte = v & 0x7f;
    v >>>= 7;
    if (v) {
      out.push(byte | 0x80);
    } else {
      out.push(byte);
      break;
    }
  }
  return out;
}

function pbFieldVarint(fieldNum: number, val: number): number[] {
  return [...pbVarint((fieldNum << 3) | 0), ...pbVarint(val)];
}

function pbFieldBytes(fieldNum: number, bytes: number[]): number[] {
  return [...pbVarint((fieldNum << 3) | 2), ...pbVarint(bytes.length), ...bytes];
}

function strToBytes(str: string): number[] {
  return Array.from(new TextEncoder().encode(str));
}

function pbLocMsg(code: string): number[] {
  const clean = code.trim().toUpperCase();
  const locType = clean.startsWith("/M/") ? 2 : 1;
  return [
    ...pbFieldVarint(1, locType),
    ...pbFieldBytes(2, strToBytes(locType === 2 ? code.trim() : clean)),
  ];
}

function pbLegMsg(dateStr: string, originCodes: string[], destCodes: string[]): number[] {
  const parts: number[] = [...pbFieldBytes(2, strToBytes(dateStr))];
  for (const orig of originCodes) {
    if (orig && orig.trim()) {
      parts.push(...pbFieldBytes(13, pbLocMsg(orig)));
    }
  }
  for (const dest of destCodes) {
    if (dest && dest.trim()) {
      parts.push(...pbFieldBytes(14, pbLocMsg(dest)));
    }
  }
  return parts;
}

function toBase64Url(bytes: number[]): string {
  const bin = String.fromCharCode(...bytes);
  const b64 =
    typeof Buffer !== "undefined"
      ? Buffer.from(bytes).toString("base64")
      : btoa(bin);
  return b64.replace(/\+/g, "-").replace(/\//g, "_");
}

export function buildGoogleFlightsUrl(params: {
  depDate: string;
  originCodes: string[];
  destCodes: string[];
  retDate?: string | null;
  currency?: CurrencyCode;
  lang?: LangCode;
  cheapestTab?: boolean;
}): string {
  const {
    depDate,
    originCodes,
    destCodes,
    retDate,
    currency = "THB",
    lang = "en",
    cheapestTab = true,
  } = params;
  const isRt = Boolean(retDate);
  const parts: number[] = [
    ...pbFieldVarint(1, 28),
    ...pbFieldVarint(2, 2),
    ...pbFieldBytes(3, pbLegMsg(depDate, originCodes, destCodes)),
  ];
  if (isRt && retDate) {
    parts.push(...pbFieldBytes(3, pbLegMsg(retDate, destCodes, originCodes)));
  }
  parts.push(
    ...pbFieldVarint(8, 1),
    ...pbFieldVarint(9, 1),
    ...pbFieldVarint(14, 1),
    ...pbFieldBytes(16, [0x08, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x01]),
    ...pbFieldVarint(19, isRt ? 1 : 2)
  );
  const tfs = encodeURIComponent(toBase64Url(parts)).replace(/%2D/g, "-").replace(/%5F/g, "_");
  const hl = lang === "th" ? "th" : lang === "de" ? "de" : "en";
  const gl = lang === "de" ? (currency === "CHF" ? "ch" : "de") : "th";
  let url = `https://www.google.com/travel/flights?hl=${hl}&gl=${gl}&curr=${currency}&tfs=${tfs}`;
  if (cheapestTab) {
    url += "&tfu=EgoIABAAGAAgAigB";
  }
  return url;
}

export function buildSkyscannerUrl(params: {
  origin: string;
  destination: string;
  depDate: string;
  retDate?: string | null;
  tripType: TripType;
  adults: number;
  children: number;
  currency?: CurrencyCode;
  directOnly?: boolean;
}): string {
  const {
    origin,
    destination,
    depDate,
    retDate,
    tripType,
    adults,
    children,
    currency = "THB",
    directOnly = false,
  } = params;
  const depYyMmDd = depDate.replace(/-/g, "").slice(2, 8);
  const origL = origin.toLowerCase();
  const destL = destination.toLowerCase();
  const directParam = directOnly ? "&preferdirects=true" : "";
  const childAges = children > 0 ? `&childrenv2=${Array(children).fill("8").join("|")}` : "";

  if (tripType === "Round-trip" && retDate) {
    const retYyMmDd = retDate.replace(/-/g, "").slice(2, 8);
    return `https://www.skyscanner.co.th/transport/flights/${origL}/${destL}/${depYyMmDd}/${retYyMmDd}/?adults=${adults}&children=${children}${childAges}&currency=${currency}&sortby=price_asc${directParam}`;
  }
  return `https://www.skyscanner.co.th/transport/flights/${origL}/${destL}/${depYyMmDd}/?adults=${adults}&children=${children}${childAges}&currency=${currency}&sortby=price_asc${directParam}`;
}

export function buildAviasalesSearchUrl(params: {
  origin: string;
  destination: string;
  depDate: string;
  retDate?: string | null;
  adults: number;
  children: number;
  currency?: CurrencyCode;
  lang?: LangCode;
  marker?: string;
  subId?: string;
  ticketLink?: string | null;
}): string {
  const {
    origin,
    destination,
    depDate,
    retDate,
    adults,
    children,
    currency = "THB",
    lang = "th",
    marker,
    subId,
    ticketLink,
  } = params;
  const isTh = lang === "th";

  const depDdMm = `${depDate.slice(8, 10)}${depDate.slice(5, 7)}`;
  const retDdMm = retDate ? `${retDate.slice(8, 10)}${retDate.slice(5, 7)}` : "";

  // Preserve exact flight deep-link (`?t=...`) returned by Travelpayouts API for 1 adult searches,
  // but NEVER reuse a one-way deep-link when a Round-trip return date is required.
  const trimmedLink = (ticketLink || "").trim();
  const isAviasalesDeepLink =
    trimmedLink.startsWith("/search/") ||
    trimmedLink.startsWith("https://www.aviasales.com/search/");
  if (adults === 1 && children === 0 && isAviasalesDeepLink) {
    try {
      const u = new URL(trimmedLink, "https://www.aviasales.com");
      const hasReturnInPath = !retDdMm || u.pathname.toUpperCase().includes(`${destination.toUpperCase()}${retDdMm}`);
      if (hasReturnInPath) {
        u.searchParams.set("currency", currency.toLowerCase());
        u.searchParams.set("locale", isTh ? "th" : lang === "de" ? "de" : "en");
        if (marker) u.searchParams.set("marker", marker);
        if (subId) u.searchParams.set("sub_id", subId);
        return u.toString();
      }
    } catch {
      // Fallback to generated search URL if ticketLink cannot be parsed
    }
  }

  const code = `${origin.toUpperCase()}${depDdMm}${destination.toUpperCase()}${retDdMm}${adults}${children > 0 ? children : ""}`;
  const qs = new URLSearchParams({
    currency: currency.toLowerCase(),
    locale: isTh ? "th" : lang === "de" ? "de" : "en",
  });
  if (marker) qs.set("marker", marker);
  if (subId) qs.set("sub_id", subId);
  return `https://www.aviasales.com/search/${code}?${qs.toString()}`;
}

export function buildDealOgImageUrl(params: {
  item: FlightResultItem;
  adults?: number;
  children?: number;
  currency?: CurrencyCode;
}): string {
  const { item, adults = 1, children = 0, currency } = params;
  const code = (item.share_code || "preview").trim();
  const paxParts = [`${adults} ${adults === 1 ? "Adult" : "Adults"}`];
  if (children > 0) {
    paxParts.push(`${children} ${children === 1 ? "Child" : "Children"}`);
  }
  const qs = new URLSearchParams({
    o: item.origin,
    d: item.dest_iata,
    dep: item.dep_date,
  });
  if (item.ret_date) qs.set("ret", item.ret_date);
  if (item.reference_price !== null && item.reference_price > 0) {
    qs.set("p", String(Math.round(item.reference_price)));
  }
  const effCurr = currency || item.currency;
  if (effCurr) qs.set("curr", effCurr);
  const airline = (item.outbound_airline || item.airline_summary || "").trim();
  if (airline) qs.set("air", airline);
  const retAirline = (item.return_airline || "").trim();
  if (item.ret_date && retAirline && retAirline !== "-") {
    qs.set("air2", retAirline);
  }
  const outTimes = (item.outbound_times || item.times_summary || "").trim();
  if (outTimes && outTimes !== "-") qs.set("t1", outTimes);
  const retTimes = (item.return_times || "").trim();
  if (item.ret_date && retTimes && retTimes !== "-") qs.set("t2", retTimes);
  if (item.stops_label) qs.set("st", item.stops_label);
  qs.set("pax", paxParts.join(", "));
  return `/api/og/${encodeURIComponent(code)}?${qs.toString()}`;
}

export function buildDealGoRedirectUrl(params: {
  item: FlightResultItem;
  provider: "aviasales" | "google" | "skyscanner";
  source: "card" | "table" | "share_page";
  currency: CurrencyCode;
  lang: LangCode;
  adults: number;
  children: number;
  utmCampaign?: string;
}): string {
  const { item, provider, source, currency, lang, adults, children, utmCampaign } = params;
  if (!item.share_code) {
    if (provider === "google") return item.google_flights_url;
    if (provider === "skyscanner") return item.skyscanner_url;
    return item.aviasales_url;
  }
  const qs = new URLSearchParams({
    p: provider,
    src: source,
    curr: currency,
    lang,
    adults: String(adults),
    children: String(children),
    o: item.origin,
    d: item.dest_iata,
    dep: item.dep_date,
  });
  if (item.ret_date) qs.set("ret", item.ret_date);
  if (item.stop_filter === "Direct Flight Only (Nonstop)") {
    qs.set("dir", "1");
  }
  const cleanUtm = (utmCampaign || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24);
  if (cleanUtm) qs.set("utm_c", cleanUtm);
  if (
    provider === "aviasales" &&
    item.aviasales_url &&
    item.aviasales_url.includes("t=") &&
    (!item.ret_date || /\/search\/[A-Z]{3}\d{4}[A-Z]{3}\d{4}/i.test(item.aviasales_url))
  ) {
    qs.set("u", item.aviasales_url);
  }
  return `/go/${encodeURIComponent(item.share_code)}?${qs.toString()}`;
}

function formatStopsLocalized(stopsLabel: string, lang: LangCode): string {
  const raw = (stopsLabel || "").trim();
  const low = raw.toLowerCase();
  if (lang === "en") return raw || "Direct";
  if (low.includes("direct") || low.includes("nonstop")) return "บินตรง";
  const m = /(\d+)/.exec(raw);
  if (m) return `ต่อเครื่อง ${m[1]} จุด`;
  if (low.includes("transit") || low.includes("stop")) return "ต่อเครื่อง";
  return raw || "ไม่ระบุ";
}

function formatStopFilterLocalized(stopFilter: StopFilter, lang: LangCode): string {
  if (lang === "en") return stopFilter;
  switch (stopFilter) {
    case "Direct Flight Only (Nonstop)":
      return "บินตรงเท่านั้น";
    case "Up to 1 Stop":
      return "แวะพักได้ 1 ครั้ง";
    case "Transit / Connecting Flights":
      return "ต่อเครื่อง";
    default:
      return "ทุกเที่ยวบิน";
  }
}

export function formatSingleTicketText(params: {
  item: FlightResultItem;
  airports: Record<string, AirportInfo>;
  adults: number;
  children: number;
  currency: CurrencyCode;
  lang: LangCode;
  rates?: Record<CurrencyCode, number>;
  shareBaseUrl?: string;
}): string {
  const {
    item,
    airports,
    adults,
    children,
    currency,
    lang,
    rates = FALLBACK_EXCHANGE_RATES,
    shareBaseUrl = "",
  } = params;
  const totalPax = adults + children;
  const srcCurr = item.currency || "THB";
  const orig = item.origin;
  const dest = item.dest_iata;
  const refPrice = item.reference_price || 0;
  const familyTotal = refPrice * totalPax;
  const sep = "━━━━━━━━━━━━━━━━━━━━";
  const shareUrl =
    shareBaseUrl && item.share_code
      ? `${shareBaseUrl.replace(/\/+$/, "")}/d/${item.share_code}?curr=${currency}&lang=${lang}&adults=${adults}&children=${children}`
      : item.aviasales_url;

  if (lang === "de") {
    const paxStr = `${adults} Erw.${children > 0 ? `, ${children} Kind(er)` : ""}`;
    const stopsTxt = formatStopsLocalized(item.stops_label, "de");
    if (item.trip_type === "Round-trip") {
      return [
        "FareTarget.com",
        "Flug-Deal Übersicht (Hin & Zurück)",
        sep,
        `Strecke: ${orig} ⇄ ${item.city_name} (${dest})`,
        `Reisedaten: ${item.dep_date} - ${item.ret_date || ""}`,
        `Reisende: ${paxStr}`,
        "",
        `Hinflug: ${item.outbound_airline} (${formatPrice(item.outbound_price, currency, lang, rates, srcCurr)})`,
        `• ${stopsTxt} (${item.outbound_times})`,
        `Rückflug: ${item.return_airline} (${formatPrice(item.return_price, currency, lang, rates, srcCurr)})`,
        `• ${stopsTxt} (${item.return_times})`,
        `• Getrennte Oneways: ${formatPrice(item.separate_total, currency, lang, rates, srcCurr)} | Kombi-Return: ${formatPrice(item.bundled_price, currency, lang, rates, srcCurr)}`,
        "",
        `Richtpreis: ${formatPrice(refPrice, currency, lang, rates, srcCurr)} / Erw.`,
        `(Gesamt ca. ${totalPax} Pers.: ${formatPrice(familyTotal, currency, lang, rates, srcCurr)})`,
        sep,
        "Angebot prüfen & buchen:",
        shareUrl,
      ].join("\n");
    }
    return [
      "FareTarget.com",
      "Flug-Deal Übersicht (Nur Hinflug)",
      sep,
      `Strecke: ${orig} ➔ ${item.city_name} (${dest})`,
      `Datum: ${item.dep_date}`,
      `Reisende: ${paxStr}`,
      "",
      `${item.outbound_airline || item.airline_summary} • ${stopsTxt} (${item.outbound_times || item.times_summary})`,
      "",
      `Richtpreis: ${formatPrice(refPrice, currency, lang, rates, srcCurr)} / Erw.`,
      `(Gesamt ca. ${totalPax} Pers.: ${formatPrice(familyTotal, currency, lang, rates, srcCurr)})`,
      sep,
      "Angebot prüfen & buchen:",
      shareUrl,
    ].join("\n");
  }

  if (lang === "en") {
    const paxStr = `${adults} Adult(s)${children > 0 ? `, ${children} Child(ren)` : ""}`;
    const stopsTxt = item.stops_label || "Direct";
    if (item.trip_type === "Round-trip") {
      return [
        "✈️ FareTarget.com",
        "Flight Deal Summary (Round-Trip)",
        sep,
        `📍 Route: ${orig} ⇄ ${item.city_name} (${dest})`,
        `📅 Dates: ${item.dep_date} - ${item.ret_date || ""}`,
        `👤 Passengers: ${paxStr}`,
        "",
        `🛫 Outbound: ${item.outbound_airline} (${formatPrice(item.outbound_price, currency, lang, rates, srcCurr)})`,
        `• ${stopsTxt} (${item.outbound_times})`,
        `🛬 Return: ${item.return_airline} (${formatPrice(item.return_price, currency, lang, rates, srcCurr)})`,
        `• ${stopsTxt} (${item.return_times})`,
        `• Separate Legs: ${formatPrice(item.separate_total, currency, lang, rates, srcCurr)} | Bundled RT: ${formatPrice(item.bundled_price, currency, lang, rates, srcCurr)}`,
        "",
        `💵 Est. Fare: ${formatPrice(refPrice, currency, lang, rates, srcCurr)} / adult`,
        `(Est. Total ${totalPax} Pax: ${formatPrice(familyTotal, currency, lang, rates, srcCurr)})`,
        sep,
        "🔗 View deal & book:",
        shareUrl,
      ].join("\n");
    }
    return [
      "✈️ FareTarget.com",
      "Flight Deal Summary (One-Way)",
      sep,
      `📍 Route: ${orig} ➔ ${item.city_name} (${dest})`,
      `📅 Date: ${item.dep_date}`,
      `👤 Passengers: ${paxStr}`,
      "",
      `🛫 ${item.outbound_airline || item.airline_summary} • ${stopsTxt} (${item.outbound_times || item.times_summary})`,
      "",
      `💵 Est. Fare: ${formatPrice(refPrice, currency, lang, rates, srcCurr)} / adult`,
      `(Est. Total ${totalPax} Pax: ${formatPrice(familyTotal, currency, lang, rates, srcCurr)})`,
      sep,
      "🔗 View deal & book:",
      shareUrl,
    ].join("\n");
  }

  const origTh = getThaiCityName(orig, airports, orig);
  const destTh = getThaiCityName(dest, airports, item.city_name);
  const depTh = formatThaiShortDateCe(item.dep_date, "th");
  const retTh = item.ret_date ? formatThaiShortDateCe(item.ret_date, "th") : "";
  const paxStr =
    children > 0 ? `ผู้ใหญ่ ${adults} ท่าน, เด็ก ${children} ท่าน` : `ผู้ใหญ่ ${adults} ท่าน`;
  const stopsTh = formatStopsLocalized(item.stops_label, "th");

  if (item.trip_type === "Round-trip") {
    return [
      "✈️ FareTarget.com",
      "อัปเดตราคาตั๋วเครื่องบิน (ไป-กลับ)",
      sep,
      `📍 เส้นทาง: ${origTh} (${orig}) ⇄ ${destTh} (${dest})`,
      `📅 เดินทาง: ${depTh} - ${retTh}`,
      `👤 ผู้เดินทาง: ${paxStr}`,
      "",
      "🛫 เที่ยวบินขาไป",
      `• สายการบิน: ${item.outbound_airline} (${formatPrice(item.outbound_price, currency, lang, rates, srcCurr)})`,
      `• ประเภท: ${stopsTh} (${item.outbound_times})`,
      "🛬 เที่ยวบินขากลับ",
      `• สายการบิน: ${item.return_airline} (${formatPrice(item.return_price, currency, lang, rates, srcCurr)})`,
      `• ประเภท: ${stopsTh} (${item.return_times})`,
      `• เทียบราคา: แยกซื้อ ${formatPrice(item.separate_total, currency, lang, rates, srcCurr)} | จองรวมไป-กลับ ${formatPrice(item.bundled_price, currency, lang, rates, srcCurr)}`,
      "",
      `💵 ราคาประมาณต่อผู้ใหญ่: ${formatPrice(refPrice, currency, lang, rates, srcCurr)} / ท่าน`,
      `(ประมาณการรวม ${totalPax} ท่าน: ${formatPrice(familyTotal, currency, lang, rates, srcCurr)})`,
      sep,
      "🔗 ดูรายละเอียดและจองตั๋ว:",
      shareUrl,
    ].join("\n");
  }

  return [
    "✈️ FareTarget.com",
    "อัปเดตราคาตั๋วเครื่องบิน (เที่ยวเดียว)",
    sep,
    `📍 เส้นทาง: ${origTh} (${orig}) ➔ ${destTh} (${dest})`,
    `📅 เดินทาง: ${depTh}`,
    `👤 ผู้เดินทาง: ${paxStr}`,
    "",
    "🛫 เที่ยวบินแนะนำ",
    `• สายการบิน: ${item.outbound_airline || item.airline_summary}`,
    `• ประเภท: ${stopsTh} (${item.outbound_times || item.times_summary})`,
    "",
    `💵 ราคาประมาณต่อผู้ใหญ่: ${formatPrice(refPrice, currency, lang, rates, srcCurr)} / ท่าน`,
    `(ประมาณการรวม ${totalPax} ท่าน: ${formatPrice(familyTotal, currency, lang, rates, srcCurr)})`,
    sep,
    "🔗 ดูรายละเอียดและจองตั๋ว:",
    shareUrl,
  ].join("\n");
}

export function formatFamilyChatSummary(params: {
  items: FlightResultItem[];
  airports: Record<string, AirportInfo>;
  tripType: TripType;
  stopFilter: StopFilter;
  adults: number;
  children: number;
  sliderMaxThb: number;
  timestampStr: string;
  currency: CurrencyCode;
  lang: LangCode;
  rates?: Record<CurrencyCode, number>;
  shareBaseUrl?: string;
}): string {
  const {
    items,
    airports,
    tripType,
    stopFilter,
    adults,
    children,
    sliderMaxThb,
    timestampStr,
    currency,
    lang,
    rates = FALLBACK_EXCHANGE_RATES,
    shareBaseUrl = "",
  } = params;
  const totalPax = adults + children;
  const sep = "━━━━━━━━━━━━━━━━━━━━";
  const medals = ["🥇", "🥈", "🥉"];

  if (lang === "de") {
    const paxStr = `${adults} Erw.${children > 0 ? `, ${children} Kind(er)` : ""}`;
    const tripDe = tripType === "Round-trip" ? "Hin & Zurück" : "Nur Hinflug";
    const stopDe = formatStopFilterLocalized(stopFilter, "de");
    const lines = [
      "FareTarget.com",
      `Flugpreis-Übersicht (${tripDe} • ${stopDe})`,
      `Reisende: ${paxStr} | Max. Budget/Pers.: ${formatPrice(sliderMaxThb, currency, lang, rates, currency)}`,
      sep,
    ];
    items.forEach((item, idx) => {
      const medal = medals[idx] || "✈";
      const srcCurr = item.currency || "THB";
      const refPrice = item.reference_price || 0;
      const total = refPrice * totalPax;
      const arrow = tripType === "Round-trip" ? "⇄" : "➔";
      const dateStr =
        tripType === "Round-trip" && item.ret_date
          ? `${item.dep_date} - ${item.ret_date}`
          : item.dep_date;
      const link =
        shareBaseUrl && item.share_code
          ? `${shareBaseUrl.replace(/\/+$/, "")}/d/${item.share_code}?curr=${currency}&lang=${lang}&adults=${adults}&children=${children}`
          : item.aviasales_url;
      lines.push(
        `${medal} ${idx + 1}. ${item.origin} ${arrow} ${item.city_name} (${item.dest_iata})`,
        `Datum: ${dateStr}`,
        `${item.airline_summary} • ${formatStopsLocalized(item.stops_label, "de")} (${item.times_summary})`,
        `Richtpreis: ${formatPrice(refPrice, currency, lang, rates, srcCurr)} / Erw. (Gesamt ${totalPax}: ${formatPrice(total, currency, lang, rates, srcCurr)})`,
        `Details & Buchung:\n${link}`,
        sep
      );
    });
    lines.push(`(Nach niedrigstem Preis sortiert • Aktualisiert ${timestampStr})`);
    return lines.join("\n");
  }

  if (lang === "en") {
    const paxStr = `${adults} Adult(s)${children > 0 ? `, ${children} Child(ren)` : ""}`;
    const lines = [
      "✈️ FareTarget.com",
      `Flight Deal Summary (${tripType} • ${stopFilter})`,
      `👤 Passengers: ${paxStr} | 💰 Max Budget/Pax: ${formatPrice(sliderMaxThb, currency, lang, rates, currency)}`,
      sep,
    ];
    items.forEach((item, idx) => {
      const medal = medals[idx] || "✈️";
      const srcCurr = item.currency || "THB";
      const refPrice = item.reference_price || 0;
      const total = refPrice * totalPax;
      const arrow = tripType === "Round-trip" ? "⇄" : "➔";
      const dateStr =
        tripType === "Round-trip" && item.ret_date
          ? `${item.dep_date} - ${item.ret_date}`
          : item.dep_date;
      const link =
        shareBaseUrl && item.share_code
          ? `${shareBaseUrl.replace(/\/+$/, "")}/d/${item.share_code}?curr=${currency}&lang=${lang}&adults=${adults}&children=${children}`
          : item.aviasales_url;
      lines.push(
        `${medal} ${idx + 1}. ${item.origin} ${arrow} ${item.city_name} (${item.dest_iata})`,
        `📅 Date: ${dateStr}`,
        `🛫 ${item.airline_summary} • ${item.stops_label} (${item.times_summary})`,
        `💵 Est. Fare: ${formatPrice(refPrice, currency, lang, rates, srcCurr)} / adult (Total ${totalPax}: ${formatPrice(total, currency, lang, rates, srcCurr)})`,
        `🔗 Book / Details:\n${link}`,
        sep
      );
    });
    lines.push(`(Sorted by lowest price • Updated ${timestampStr})`);
    return lines.join("\n");
  }

  const tripTh = tripType === "Round-trip" ? "ไป-กลับ" : "เที่ยวเดียว";
  const stopTh = formatStopFilterLocalized(stopFilter, "th");
  const paxStr =
    children > 0 ? `ผู้ใหญ่ ${adults} ท่าน, เด็ก ${children} ท่าน` : `ผู้ใหญ่ ${adults} ท่าน`;
  const lines = [
    "✈️ FareTarget.com",
    `อัปเดตราคาตั๋วเครื่องบินทั้งหมด (${tripTh} • ${stopTh})`,
    `👤 ผู้เดินทาง: ${paxStr} | 💰 งบต่อท่านไม่เกิน: ${formatPrice(sliderMaxThb, currency, lang, rates, currency)}`,
    sep,
  ];
  items.forEach((item, idx) => {
    const medal = medals[idx] || "✈️";
    const srcCurr = item.currency || "THB";
    const origTh = getThaiCityName(item.origin, airports, item.origin);
    const destTh = getThaiCityName(item.dest_iata, airports, item.city_name);
    const depTh = formatThaiShortDateCe(item.dep_date, "th");
    const retTh = item.ret_date ? formatThaiShortDateCe(item.ret_date, "th") : "";
    const dateStr = tripType === "Round-trip" && retTh ? `${depTh} - ${retTh}` : depTh;
    const arrow = tripType === "Round-trip" ? "⇄" : "➔";
    const refPrice = item.reference_price || 0;
    const total = refPrice * totalPax;
    const stopsTh = formatStopsLocalized(item.stops_label, "th");
    const link =
      shareBaseUrl && item.share_code
        ? `${shareBaseUrl.replace(/\/+$/, "")}/d/${item.share_code}?curr=${currency}&lang=${lang}&adults=${adults}&children=${children}`
        : item.aviasales_url;
    lines.push(
      `${medal} ${idx + 1}. ${origTh} (${item.origin}) ${arrow} ${destTh} (${item.dest_iata})`,
      `📅 เดินทาง: ${dateStr}`,
      `🛫 ${item.airline_summary} • ${stopsTh} (${item.times_summary})`,
      `💵 ราคาประมาณ: ${formatPrice(refPrice, currency, lang, rates, srcCurr)} / ท่าน (รวม ${totalPax} ท่าน: ${formatPrice(total, currency, lang, rates, srcCurr)})`,
      `🔗 ดูรายละเอียดและจองตั๋ว:\n${link}`,
      sep
    );
  });
  lines.push(`(เรียงจากราคาถูกที่สุด อัปเดตเมื่อ ${timestampStr})`);
  return lines.join("\n");
}

const MAX_LINE_ENCODED_LEN = 1100;

/**
 * Compact LINE-safe summary formatter.
 * LINE's `line.me/R/msg/text/?` redirects to `social-plugins.line.me/lineit/login?returnUrl=...`
 * which double-encodes query params and throws HTTP 400 when encoded text grows too large.
 */
export function formatLineSummaryText(params: {
  items: FlightResultItem[];
  airports: Record<string, AirportInfo>;
  tripType: TripType;
  adults: number;
  children: number;
  currency: CurrencyCode;
  lang: LangCode;
  rates?: Record<CurrencyCode, number>;
  shareBaseUrl?: string;
}): string {
  const {
    items,
    airports,
    tripType,
    adults,
    children,
    currency,
    lang,
    rates = FALLBACK_EXCHANGE_RATES,
    shareBaseUrl = "",
  } = params;

  if (items.length === 0) return "";

  const baseUrl = (shareBaseUrl || "https://faretarget.com").replace(/\/+$/, "");
  const totalPax = adults + children;
  const isTh = lang !== "en";
  const medals = ["🥇", "🥈", "🥉"];

  if (items.length === 1) {
    const item = items[0];
    const srcCurr = item.currency || "THB";
    const formattedPrice = formatPrice(item.reference_price || 0, currency, lang, rates, srcCurr);
    const dealUrl = item.share_code
      ? `${baseUrl}/d/${item.share_code}?curr=${currency}&lang=${isTh ? "th" : "en"}`
      : baseUrl;
    const rawTimes = (item.outbound_times || item.times_summary || "").trim();
    const airline = (item.outbound_airline || item.airline_summary || "").trim();
    const metaParts: string[] = [];

    if (isTh) {
      const origCity = getThaiCityName(item.origin, airports, item.origin);
      const destCity = getThaiCityName(item.dest_iata, airports, item.city_name);
      const tripTypeTh = tripType === "Round-trip" ? "ไป-กลับ" : "เที่ยวเดียว";
      const stopsTh = formatStopsLocalized(item.stops_label, "th");
      const depTh = formatThaiShortDateCe(item.dep_date, "th");
      const retTh = tripType === "Round-trip" && item.ret_date ? formatThaiShortDateCe(item.ret_date, "th") : "";
      const dateTh = retTh ? `${depTh} - ${retTh}` : depTh;

      if (dateTh) metaParts.push(dateTh);
      const flightInfo = [airline, rawTimes].filter(Boolean).join(" ");
      if (flightInfo) metaParts.push(flightInfo);

      const singleLines = [
        `ดีลตั๋วเครื่องบิน: ${origCity} (${item.origin}) -> ${destCity} (${item.dest_iata})`,
        `ราคาเริ่มต้น: ${formattedPrice} / คน (${[tripTypeTh, stopsTh].filter(Boolean).join(" • ")})`,
      ];
      if (metaParts.length > 0) {
        singleLines.push(`เดินทาง: ${metaParts.join(" | ")}`);
      }
      singleLines.push(`ดูราคาล่าสุด & จอง:\n${dealUrl}`);
      return singleLines.join("\n");
    }

    const tripTypeEn = tripType === "Round-trip" ? "Round-trip" : "One-way";
    const stopsEn = formatStopsLocalized(item.stops_label, "en");
    const dateEn = tripType === "Round-trip" && item.ret_date
      ? `${item.dep_date} - ${item.ret_date}`
      : item.dep_date;

    if (dateEn) metaParts.push(dateEn);
    const flightInfoEn = [airline, rawTimes].filter(Boolean).join(" ");
    if (flightInfoEn) metaParts.push(flightInfoEn);

    const destLabel = item.city_name ? `${item.dest_iata} (${item.city_name})` : item.dest_iata;
    const singleLinesEn = [
      `Flight Deal: ${item.origin} -> ${destLabel}`,
      `From ${formattedPrice} / adult (${[tripTypeEn, stopsEn].filter(Boolean).join(" • ")})`,
    ];
    if (metaParts.length > 0) {
      singleLinesEn.push(metaParts.join(" | "));
    }
    singleLinesEn.push(`Check price & book:\n${dealUrl}`);
    return singleLinesEn.join("\n");
  }

  const header = isTh
    ? `✈️ FareTarget • ดีลตั๋วถูกสุด (${tripType === "Round-trip" ? "ไป-กลับ" : "เที่ยวเดียว"} • ${totalPax} ท่าน)`
    : `✈️ FareTarget • Top Deals (${tripType} • ${totalPax} pax)`;

  const buildDealBlock = (item: FlightResultItem, idx: number): string => {
    const medal = medals[idx] || "•";
    const srcCurr = item.currency || "THB";
    const price = formatPrice(item.reference_price || 0, currency, lang, rates, srcCurr);
    const link = item.share_code ? `${baseUrl}/d/${item.share_code}?curr=${currency}` : baseUrl;

    if (isTh) {
      const origTh = getThaiCityName(item.origin, airports, item.origin);
      const destTh = getThaiCityName(item.dest_iata, airports, item.city_name);
      const depTh = formatThaiShortDateCe(item.dep_date, "th");
      const retTh = tripType === "Round-trip" && item.ret_date
        ? `-${formatThaiShortDateCe(item.ret_date, "th")}`
        : "";
      return `${medal} ${origTh}(${item.origin}) ➔ ${destTh}(${item.dest_iata}) ${price} (${depTh}${retTh})\n${link}`;
    }

    const dateEn = tripType === "Round-trip" && item.ret_date
      ? `${item.dep_date} - ${item.ret_date}`
      : item.dep_date;
    return `${medal} ${item.origin} ➔ ${item.city_name} (${item.dest_iata}) ${price} (${dateEn})\n${link}`;
  };

  const included: string[] = [];
  for (let i = 0; i < items.length; i++) {
    const block = buildDealBlock(items[i], i);
    const remaining = items.length - (i + 1);
    const moreLine = remaining > 0
      ? isTh
        ? `\n...และอีก ${remaining} เส้นทาง ดูเพิ่มที่ ${baseUrl}`
        : `\n...and ${remaining} more routes on ${baseUrl}`
      : "";
    const candidate = `${header}\n${[...included, block].join("\n")}${moreLine}`;

    if (i > 0 && encodeURIComponent(candidate).length > MAX_LINE_ENCODED_LEN) {
      break;
    }
    included.push(block);
  }

  const omitted = items.length - included.length;
  const footer = omitted > 0
    ? isTh
      ? `\n...และอีก ${omitted} เส้นทาง ดูเพิ่มที่ ${baseUrl}`
      : `\n...and ${omitted} more routes on ${baseUrl}`
    : "";

  const finalStr = `${header}\n${included.join("\n")}${footer}`;
  if (encodeURIComponent(finalStr).length <= MAX_LINE_ENCODED_LEN) {
    return finalStr;
  }

  // Fallback for ultra-long single city name: concise top 1 deal
  const top = items[0];
  const topPrice = formatPrice(top.reference_price || 0, currency, lang, rates, top.currency || "THB");
  const topLink = top.share_code ? `${baseUrl}/d/${top.share_code}?curr=${currency}` : baseUrl;
  return isTh
    ? `✈️ FareTarget: ${top.origin} ➔ ${top.dest_iata} ${topPrice}\n${topLink}`
    : `✈️ FareTarget: ${top.origin} ➔ ${top.dest_iata} ${topPrice}\n${topLink}`;
}
