import { NextRequest, NextResponse } from "next/server";
import { formatNativePrice, normalizeCurrency } from "@/lib/currency";
import { getDealByShareCode } from "@/lib/deals-store";
import { renderOgPngResponse } from "@/lib/og-png-renderer";
import { getServerCatalogBundle } from "@/lib/server-catalog";

function escXml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncateText(text: string, maxChars: number): string {
  const clean = String(text || "").trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, Math.max(1, maxChars - 3)).trim()}...`;
}

function approxTextWidth(
  text: string,
  fontSize: number,
  weight: "bold" | "semibold" | "regular" = "bold"
): number {
  let units = 0;
  for (const ch of text) {
    if (ch === " ") {
      units += 0.28;
    } else if ("ilIjtf1!.,:;'\"|".includes(ch)) {
      units += 0.31;
    } else if ("mwMW@".includes(ch)) {
      units += 0.92;
    } else if (ch >= "A" && ch <= "Z") {
      units += 0.74;
    } else if (ch >= "0" && ch <= "9") {
      units += 0.58;
    } else if ((ch >= "a" && ch <= "z")) {
      units += 0.60;
    } else {
      units += 0.58;
    }
  }
  const weightScale = weight === "bold" ? 1.17 : weight === "semibold" ? 1.1 : 1.04;
  return Math.ceil(units * fontSize * weightScale);
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function parseIsoDate(dateStr?: string | null): { y: string; m: string; d: string } | null {
  const clean = (dateStr || "").trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (!match) return null;
  const monthIdx = Number(match[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return null;
  return { y: match[1], m: MONTHS[monthIdx], d: String(Number(match[3])) };
}

function formatHumanDateRange(depDate?: string | null, retDate?: string | null): string {
  const dep = parseIsoDate(depDate);
  if (!dep) return depDate?.trim() || "Smart Scan Deal";

  if (retDate) {
    const ret = parseIsoDate(retDate);
    if (ret) {
      if (dep.y === ret.y) {
        return `${dep.d} ${dep.m} - ${ret.d} ${ret.m} ${ret.y}`;
      }
      return `${dep.d} ${dep.m} ${dep.y} - ${ret.d} ${ret.m} ${ret.y}`;
    }
    return `${dep.d} ${dep.m} ${dep.y} - ${retDate.trim()}`;
  }
  return `${dep.d} ${dep.m} ${dep.y}`;
}

function formatShortDayMonth(dateStr?: string | null): string {
  const parsed = parseIsoDate(dateStr);
  if (!parsed) return truncateText(dateStr || "", 12);
  return `${parsed.d} ${parsed.m}`;
}

function formatOgDurationMinutes(totalMin: number): string {
  const mins = Math.max(15, Math.round(totalMin / 5) * 5);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function estimateOgDurationFallback(
  orig: { lat?: number; lon?: number } | undefined,
  dest: { lat?: number; lon?: number } | undefined,
  stopsLabel: string
): string {
  if (!orig || !dest || (!orig.lat && !orig.lon) || (!dest.lat && !dest.lon)) {
    return "";
  }
  const R = 6371;
  const dLat = (((dest.lat || 0) - (orig.lat || 0)) * Math.PI) / 180;
  const dLon = (((dest.lon || 0) - (orig.lon || 0)) * Math.PI) / 180;
  const lat1 = ((orig.lat || 0) * Math.PI) / 180;
  const lat2 = ((dest.lat || 0) * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  const distKm = 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));

  const stopMatch = /(\d+)\s*stop/i.exec(stopsLabel || "");
  const stopsCount = stopMatch
    ? Number(stopMatch[1]) || 1
    : /transit/i.test(stopsLabel || "")
      ? 1
      : 0;
  const estMin = (distKm / 780) * 60 + 35 + stopsCount * 115;
  return formatOgDurationMinutes(estMin);
}

function parseOgFlightSchedule(raw?: string | null): { depTime: string; duration: string } {
  const clean = String(raw || "")
    .replace(/เวลาบิน/g, "")
    .replace(/ชม\./g, "h")
    .replace(/น\./g, "m")
    .replace(/\bair\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!clean || clean === "-" || clean.toLowerCase() === "check schedule") {
    return { depTime: "", duration: "" };
  }

  const timeMatch = /(\d{1,2}:\d{2})(?:\s*(AM|PM))?/i.exec(clean);
  let depTime = timeMatch ? timeMatch[1] : "";
  if (timeMatch && timeMatch[2]) {
    const [hhRaw, mm] = timeMatch[1].split(":").map(Number);
    let hh = hhRaw % 12;
    if (timeMatch[2].toUpperCase() === "PM") hh += 12;
    depTime = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  }

  const durMatch = /(\d+\s*h(?:\s*\d+\s*m)?|\d+\s*m)/i.exec(clean);
  let duration = durMatch
    ? durMatch[1].replace(/\s*h/i, "h").replace(/\s*m/i, "m").replace(/\s+/g, " ").trim()
    : "";

  if (!duration) {
    const rangeMatch = /(\d{1,2}):(\d{2})\s*(AM|PM)?\s*[–\-—]\s*(\d{1,2}):(\d{2})\s*(AM|PM)?/i.exec(clean);
    if (rangeMatch) {
      const toMin = (hStr: string, mStr: string, ap?: string) => {
        let h = Number(hStr);
        const m = Number(mStr);
        if (ap) {
          h = h % 12;
          if (ap.toUpperCase() === "PM") h += 12;
        }
        return h * 60 + m;
      };
      let diff = toMin(rangeMatch[4], rangeMatch[5], rangeMatch[6]) - toMin(rangeMatch[1], rangeMatch[2], rangeMatch[3]);
      if (diff <= 0) diff += 24 * 60;
      if (diff >= 20 && diff <= 40 * 60) {
        duration = formatOgDurationMinutes(diff);
      }
    }
  }

  return { depTime, duration };
}

function formatAirportChipLabel(rawName: string | undefined, city: string, code: string): string {
  const name = (rawName || "").trim();
  if (!name) {
    return code === "TYO" ? "All Airports" : city;
  }

  let short = name.replace(/\bInternational Airport\b/gi, "Intl").trim();
  if (/\bAirport$/i.test(short)) {
    const stripped = short.replace(/\s+Airport$/i, "").trim();
    if (stripped && stripped.toLowerCase() !== city.toLowerCase()) {
      short = stripped;
    }
  }
  return truncateText(short, 24);
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const sp = req.nextUrl.searchParams;
  const wantPng =
    code.toLowerCase().endsWith(".png") ||
    sp.get("format") === "png";
  const ratio: "1.91:1" | "1:1" =
    sp.get("ratio") === "1:1" || sp.get("size") === "square" ? "1:1" : "1.91:1";
  const cleanCode = code.replace(/\.(png|svg)$/i, "");
  const deal =
    cleanCode && cleanCode !== "preview" ? await getDealByShareCode(cleanCode) : null;
  const { airports } = getServerCatalogBundle();

  const fbOrigin = (sp.get("o") || "").trim().toUpperCase();
  const fbDest = (sp.get("d") || "").trim().toUpperCase();
  const fbDep = (sp.get("dep") || "").trim() || null;
  const fbRet = (sp.get("ret") || "").trim() || null;
  const fbPriceRaw = Number(sp.get("p") || "");
  const fbPrice = Number.isFinite(fbPriceRaw) && fbPriceRaw > 0 ? Math.round(fbPriceRaw) : null;
  const fbAirline = (sp.get("air") || "").trim();
  const fbAirline2 = (sp.get("air2") || "").trim();
  const fbTimes1 = (sp.get("t1") || "").trim();
  const fbTimes2 = (sp.get("t2") || "").trim();
  const fbStops = (sp.get("st") || "").trim();
  const fbPax = truncateText((sp.get("pax") || "").trim() || "1 Adult", 24);
  const effCurr = deal?.currency || normalizeCurrency(sp.get("curr")) || "THB";

  const originCode = (deal?.origin || fbOrigin || "BKK").trim().toUpperCase();
  const destCode = (deal?.dest_iata || fbDest || "TYO").trim().toUpperCase();

  const origInfo = airports[originCode];
  const destInfo = airports[destCode];

  const rawOrigCity = truncateText(origInfo?.city || originCode, 20);
  const rawDestCity = truncateText(
    destInfo?.city || deal?.city_name || (destCode === "TYO" ? "Tokyo" : destCode),
    22
  );

  const rawOrigAirport = formatAirportChipLabel(origInfo?.name, rawOrigCity, originCode);
  const rawDestAirport = formatAirportChipLabel(destInfo?.name, rawDestCity, destCode);

  const effDepDate = deal?.dep_date || fbDep;
  const effRetDate = deal?.ret_date ?? fbRet;
  const rawDateStr = formatHumanDateRange(effDepDate, effRetDate);
  const depDateShort = formatHumanDateRange(effDepDate, null) || "Outbound";
  const retDateShort = formatHumanDateRange(effRetDate, null) || "Return";
  const rawTripType = deal?.trip_type || (effRetDate ? "Round-trip" : "One-way");
  const isRoundTrip = Boolean(effRetDate) || rawTripType === "Round-trip";

  const outSched = parseOgFlightSchedule(deal?.outbound_times || deal?.times_summary || fbTimes1);
  const retSched = parseOgFlightSchedule(deal?.return_times || fbTimes2);

function normalizeOgAirlineName(raw: string): string {
  const clean = String(raw || "").trim();
  if (/^thai$/i.test(clean)) return "Thai Airways";
  if (/^thai\s*\(TG\)$/i.test(clean)) return "Thai Airways (TG)";
  if (/^thai airways international$/i.test(clean)) return "Thai Airways";
  return clean;
}

  const outboundAirlineRaw = normalizeOgAirlineName(deal?.outbound_airline || deal?.airline_summary || fbAirline || "");
  const returnAirlineRaw = normalizeOgAirlineName(deal?.return_airline || fbAirline2 || "");
  const hasMixedAirlines = Boolean(
    isRoundTrip &&
      outboundAirlineRaw &&
      returnAirlineRaw &&
      outboundAirlineRaw !== "-" &&
      returnAirlineRaw !== "-" &&
      outboundAirlineRaw.toLowerCase() !== returnAirlineRaw.toLowerCase()
  );

  const outboundAirline = truncateText(outboundAirlineRaw || "FareTarget Flight Deal", 34);
  const returnAirline = truncateText(returnAirlineRaw || outboundAirline, 34);
  const rawAirline = truncateText(
    hasMixedAirlines
      ? `${outboundAirlineRaw} + ${returnAirlineRaw}`
      : outboundAirlineRaw || "FareTarget Flight Deal",
    38
  );
  const rawStops = truncateText(deal?.stops_label || fbStops || "Best Fare", 24);
  if (outSched.depTime && !outSched.duration) {
    outSched.duration = estimateOgDurationFallback(origInfo, destInfo, rawStops);
  }
  if (retSched.depTime && !retSched.duration) {
    retSched.duration = outSched.duration || estimateOgDurationFallback(destInfo, origInfo, rawStops);
  }
  const effPrice = deal?.reference_price ?? fbPrice;
  const rawPrice = effPrice
    ? formatNativePrice(effPrice, effCurr)
    : "Check Fare";

  const safeLeft = 64;
  const safeRight = 1136;
  const maxContentW = safeRight - safeLeft;

  let heroFontSize = 64;
  const arrowCircleR = 25;
  const arrowGap = 26;
  const arrowBlockW = arrowCircleR * 2 + arrowGap * 2;

  let origCityW = approxTextWidth(rawOrigCity, heroFontSize, "bold");
  let destCityW = approxTextWidth(rawDestCity, heroFontSize, "bold");
  let totalHeroW = origCityW + arrowBlockW + destCityW;

  if (totalHeroW > maxContentW) {
    heroFontSize = Math.max(42, Math.floor((heroFontSize * maxContentW) / totalHeroW));
    origCityW = approxTextWidth(rawOrigCity, heroFontSize, "bold");
    destCityW = approxTextWidth(rawDestCity, heroFontSize, "bold");
    totalHeroW = origCityW + arrowBlockW + destCityW;
  }

  const chipFontSize = 22;
  const airlineFontSize = rawAirline.length > 30 ? 25 : 29;
  const priceFontSize = rawPrice.length > 12 ? 56 : 66;

  if (wantPng) {
    return renderOgPngResponse({
      ratio,
      originCode,
      destCode,
      origCity: rawOrigCity,
      destCity: rawDestCity,
      origAirport: rawOrigAirport,
      destAirport: rawDestAirport,
      dateStr: rawDateStr,
      depDateShort,
      retDateShort,
      tripType: rawTripType,
      isRoundTrip,
      paxLabel: fbPax,
      outDepTime: outSched.depTime,
      outDuration: outSched.duration,
      retDepTime: retSched.depTime,
      retDuration: retSched.duration,
      airline: rawAirline,
      outboundAirline,
      returnAirline,
      hasMixedAirlines,
      stops: rawStops,
      price: rawPrice,
      heroFontSize,
      chipFontSize,
      airlineFontSize,
      priceFontSize,
    });
  }

  const stopsFontSize = 21;
  const stopsPillW = Math.max(
    160,
    Math.min(340, approxTextWidth(rawStops, stopsFontSize, "bold") + 52)
  );
  const stopsPillX = 1136 - stopsPillW;
  const stopsTextX = stopsPillX + stopsPillW / 2;

  const rtPillW = 154;
  const rtPillX = stopsPillX - 14 - rtPillW;
  const rtPillSvg = isRoundTrip
    ? `<rect x="${rtPillX}" y="54" width="${rtPillW}" height="52" rx="26" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>
  <text x="${rtPillX + rtPillW / 2}" y="87" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="600" fill="#F1F5F9">Round-trip</text>`
    : "";

  const heroBaselineY = 224;
  const arrowCenterX = safeLeft + origCityW + arrowGap + arrowCircleR;
  const arrowCenterY = heroBaselineY - Math.round(heroFontSize * 0.34);
  const destCityX = arrowCenterX + arrowCircleR + arrowGap;

  const heroArrowSvg = isRoundTrip
    ? `<path d="M-11 -5 H11 M5 -10 L11 -5 L5 0" fill="none" stroke="#36CE66" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M11 5 H-11 M-5 0 L-11 5 L-5 10" fill="none" stroke="#36CE66" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<path d="M-11 0 H10 M4 -7 L11 0 L4 7" fill="none" stroke="#36CE66" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;

  const outDepText = outSched.depTime ? `Dep ${outSched.depTime}` : "Outbound";
  const retDepText = retSched.depTime ? `Dep ${retSched.depTime}` : "Return";

  if (ratio === "1:1") {
    const sqStopsPillX = 1024 - stopsPillW;
    const sqStopsTextX = sqStopsPillX + stopsPillW / 2;
    const sqRtPillX = sqStopsPillX - 14 - rtPillW;
    const sqRtPillSvg = isRoundTrip
      ? `<rect x="${sqRtPillX}" y="54" width="${rtPillW}" height="52" rx="26" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.28)" stroke-width="2"/>
  <text x="${sqRtPillX + rtPillW / 2}" y="87" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="600" fill="#F1F5F9">Round-trip</text>`
      : "";
    const sqCircleR = 27;
    const sqArrowGap = 26;
    const sqArrowBlockW = sqCircleR * 2 + sqArrowGap * 2;
    let sqHeroSize = Math.min(68, Math.max(44, heroFontSize + 4));
    let sqOrigW = approxTextWidth(rawOrigCity, sqHeroSize, "bold");
    let sqDestW = approxTextWidth(rawDestCity, sqHeroSize, "bold");
    if (sqOrigW + sqArrowBlockW + sqDestW > 968) {
      sqHeroSize = Math.max(
        40,
        Math.floor((sqHeroSize * (968 - sqArrowBlockW)) / Math.max(1, sqOrigW + sqDestW))
      );
      sqOrigW = approxTextWidth(rawOrigCity, sqHeroSize, "bold");
      sqDestW = approxTextWidth(rawDestCity, sqHeroSize, "bold");
    }
    const sqArrowX = 56 + sqOrigW + sqArrowGap + sqCircleR;
    const sqDestX = sqArrowX + sqCircleR + sqArrowGap;
    const sqPriceSize = rawPrice.length > 12 ? 60 : 70;
    const sqDepPillW = Math.max(166, Math.min(264, approxTextWidth(depDateShort, 20, "bold") + 46));
    const sqRetPillW = Math.max(166, Math.min(264, approxTextWidth(retDateShort, 20, "bold") + 46));
    const sqDepPillX = 994 - sqDepPillW;
    const sqRetPillX = 994 - sqRetPillW;

    const sqCardsSvg = isRoundTrip
      ? `
  <rect x="56" y="346" width="968" height="220" rx="22" fill="rgba(255,255,255,0.09)" stroke="rgba(54,206,102,0.52)" stroke-width="2"/>
  <rect x="86" y="376" width="168" height="40" rx="20" fill="rgba(54,206,102,0.18)" stroke="rgba(54,206,102,0.45)" stroke-width="1.5"/>
  <text x="170" y="403" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="800" fill="#86EFAC">ROUND-TRIP</text>
  <rect x="${sqDepPillX}" y="376" width="${sqDepPillW}" height="40" rx="20" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
  <text x="${sqDepPillX + sqDepPillW / 2}" y="403" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="800" fill="#FFFFFF">${escXml(depDateShort)}</text>
  <text x="86" y="474" font-family="Arial, Helvetica, sans-serif" font-size="42" font-weight="800" fill="#FFFFFF">${escXml(outDepText)}${outSched.duration ? `<tspan fill="rgba(255,255,255,0.38)">  •  </tspan><tspan font-size="32" fill="#36CE66">${escXml(outSched.duration)}</tspan>` : ""}</text>
  <text x="86" y="528" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="600" fill="#CBD5E1">${escXml(outboundAirline)}  <tspan fill="rgba(255,255,255,0.35)">•</tspan>  <tspan fill="#A7F3D0">${escXml(rawStops)}</tspan></text>

  <rect x="56" y="590" width="968" height="220" rx="22" fill="rgba(255,255,255,0.09)" stroke="rgba(196,181,253,0.48)" stroke-width="2"/>
  <rect x="86" y="620" width="136" height="40" rx="20" fill="rgba(196,181,253,0.18)" stroke="rgba(196,181,253,0.45)" stroke-width="1.5"/>
  <text x="154" y="647" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="800" fill="#DDD6FE">RETURN</text>
  <rect x="${sqRetPillX}" y="620" width="${sqRetPillW}" height="40" rx="20" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
  <text x="${sqRetPillX + sqRetPillW / 2}" y="647" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="800" fill="#FFFFFF">${escXml(retDateShort)}</text>
  <text x="86" y="718" font-family="Arial, Helvetica, sans-serif" font-size="42" font-weight="800" fill="#FFFFFF">${escXml(retDepText)}${retSched.duration ? `<tspan fill="rgba(255,255,255,0.38)">  •  </tspan><tspan font-size="32" fill="#FCD34D">${escXml(retSched.duration)}</tspan>` : ""}</text>
  <text x="86" y="772" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="600" fill="#CBD5E1">${escXml(returnAirline)}  <tspan fill="rgba(255,255,255,0.35)">•</tspan>  <tspan fill="#DDD6FE">${escXml(rawStops)}</tspan></text>`
      : `
  <rect x="56" y="380" width="968" height="320" rx="22" fill="rgba(255,255,255,0.09)" stroke="rgba(54,206,102,0.52)" stroke-width="2"/>
  <rect x="86" y="420" width="144" height="42" rx="21" fill="rgba(54,206,102,0.18)" stroke="rgba(54,206,102,0.45)" stroke-width="1.5"/>
  <text x="158" y="448" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="800" fill="#86EFAC">ONE-WAY</text>
  <rect x="${sqDepPillX}" y="420" width="${sqDepPillW}" height="42" rx="21" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
  <text x="${sqDepPillX + sqDepPillW / 2}" y="448" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="800" fill="#FFFFFF">${escXml(depDateShort)}</text>
  <text x="86" y="544" font-family="Arial, Helvetica, sans-serif" font-size="48" font-weight="800" fill="#FFFFFF">${escXml(outDepText)}${outSched.duration ? `<tspan fill="rgba(255,255,255,0.38)">  •  </tspan><tspan font-size="36" fill="#36CE66">${escXml(outSched.duration)}</tspan>` : ""}</text>
  <text x="86" y="618" font-family="Arial, Helvetica, sans-serif" font-size="26" font-weight="600" fill="#CBD5E1">${escXml(outboundAirline)}  <tspan fill="rgba(255,255,255,0.35)">•</tspan>  <tspan fill="#A7F3D0">${escXml(fbPax)}</tspan></text>`;

    const sqFooterLeftLabel = isRoundTrip ? "PASSENGERS" : "AIRLINE";
    const sqFooterLeftVal = isRoundTrip ? fbPax : rawAirline;
    const sqFooterPriceLabel = isRoundTrip ? "EST. ROUND-TRIP / ADULT" : "ESTIMATED FARE / ADULT";

    const sqSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080">
  <defs>
    <linearGradient id="sqbg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0A192F"/>
      <stop offset="52%" stop-color="#1E1B4B"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
    <radialGradient id="sqa1" cx="15%" cy="16%" r="48%">
      <stop offset="0%" stop-color="#8A2BE2" stop-opacity="0.62"/>
      <stop offset="100%" stop-color="#8A2BE2" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="sqa2" cx="90%" cy="16%" r="48%">
      <stop offset="0%" stop-color="#FF7043" stop-opacity="0.48"/>
      <stop offset="100%" stop-color="#FF7043" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="sqa3" cx="20%" cy="88%" r="48%">
      <stop offset="0%" stop-color="#065F46" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#065F46" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1080" height="1080" fill="url(#sqbg)"/>
  <rect width="1080" height="1080" fill="url(#sqa1)"/>
  <rect width="1080" height="1080" fill="url(#sqa2)"/>
  <rect width="1080" height="1080" fill="url(#sqa3)"/>

  <circle cx="84" cy="82" r="26" fill="rgba(255,255,255,0.12)" stroke="#36CE66" stroke-width="3"/>
  <path d="M70 96C73 93 75.5 90 79 86.5" stroke="#36CE66" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="3.4 3.4"/>
  <g transform="translate(57 53) scale(1.4) rotate(45 20 20)">
    <path d="M20 9.5C21.2 9.5 21.8 11 21.8 13V17.4L29 21.8C29.4 22.1 29.5 22.8 29.1 23.2C28.8 23.5 28.4 23.5 28 23.4L21.8 21.3V26L24.4 27.8V29.3L20 28.2L15.6 29.3V27.8L18.2 26V21.3L12 23.4C11.6 23.5 11.2 23.5 10.9 23.2C10.5 22.8 10.6 22.1 11 21.8L18.2 17.4V13C18.2 11 18.8 9.5 20 9.5Z" fill="#FFFFFF"/>
  </g>
  <text x="126" y="93" font-family="Arial, Helvetica, sans-serif" font-size="30" font-weight="300" letter-spacing="5" fill="#FFFFFF">FARE<tspan font-weight="800" fill="#36CE66">TARGET</tspan></text>

  ${sqRtPillSvg}
  <rect x="${sqStopsPillX}" y="54" width="${stopsPillW}" height="52" rx="26" fill="rgba(54,206,102,0.18)" stroke="#36CE66" stroke-width="2"/>
  <text x="${sqStopsTextX}" y="87" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="${stopsFontSize}" font-weight="700" fill="#D1FAE5">${escXml(rawStops)}</text>

  <text x="56" y="230" font-family="Arial, Helvetica, sans-serif" font-size="${sqHeroSize}" font-weight="800" fill="#FFFFFF">${escXml(rawOrigCity)}</text>
  <g transform="translate(${sqArrowX} 206)">
    <circle cx="0" cy="0" r="27" fill="rgba(54,206,102,0.2)" stroke="#36CE66" stroke-width="2.5"/>
    ${heroArrowSvg}
  </g>
  <text x="${sqDestX}" y="230" font-family="Arial, Helvetica, sans-serif" font-size="${sqHeroSize}" font-weight="800" fill="#FFFFFF">${escXml(rawDestCity)}</text>
  <text x="56" y="294" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="600" fill="#CBD5E1"><tspan font-weight="800" fill="#6EE7B7">${escXml(originCode)}</tspan> ${escXml(rawOrigAirport)}  <tspan font-weight="800" fill="#36CE66">&#8594;</tspan>  <tspan font-weight="800" fill="#6EE7B7">${escXml(destCode)}</tspan> ${escXml(rawDestAirport)}</text>

  ${sqCardsSvg}

  <line x1="56" y1="868" x2="1024" y2="868" stroke="rgba(255,255,255,0.22)" stroke-width="2" stroke-dasharray="10 8"/>
  <text x="56" y="930" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" letter-spacing="1.4" fill="#94A3B8">${escXml(sqFooterLeftLabel)}</text>
  <text x="56" y="984" font-family="Arial, Helvetica, sans-serif" font-size="34" font-weight="800" fill="#FFFFFF">${escXml(sqFooterLeftVal)}</text>

  <text x="1024" y="928" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="21" font-weight="700" letter-spacing="1" fill="#A7F3D0">${escXml(sqFooterPriceLabel)}</text>
  <text x="1024" y="1002" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="${sqPriceSize}" font-weight="800" fill="#36CE66">${escXml(rawPrice)}</text>
</svg>`;

    return new NextResponse(sqSvg, {
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=86400",
      },
    });
  }

  const rtDepPillW191 = Math.max(132, Math.min(200, approxTextWidth(depDateShort, 16, "bold") + 34));
  const rtRetPillW191 = Math.max(132, Math.min(200, approxTextWidth(retDateShort, 16, "bold") + 34));
  const rtDepPillX191 = 566 - rtDepPillW191;
  const rtRetPillX191 = 1114 - rtRetPillW191;

  const middleSvg = isRoundTrip
    ? `<!-- Round-Trip Option A (Refined): Airport Subtitle + 2-Column Legs with Full Dates & Airlines -->
  <text x="64" y="274" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="600" fill="#E2E8F0"><tspan font-weight="800" fill="#6EE7B7">${escXml(originCode)}</tspan> ${escXml(rawOrigAirport)}  <tspan font-weight="800" fill="#36CE66">&#8644;</tspan>  <tspan font-weight="800" fill="#6EE7B7">${escXml(destCode)}</tspan> ${escXml(rawDestAirport)}</text>

  <rect x="64" y="294" width="524" height="126" rx="16" fill="rgba(255,255,255,0.1)" stroke="rgba(54,206,102,0.52)" stroke-width="1.5"/>
  <text x="88" y="330" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="800" fill="#36CE66">ROUND-TRIP</text>
  <rect x="${rtDepPillX191}" y="308" width="${rtDepPillW191}" height="30" rx="15" fill="rgba(54,206,102,0.16)" stroke="rgba(54,206,102,0.45)" stroke-width="1"/>
  <text x="${rtDepPillX191 + rtDepPillW191 / 2}" y="329" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="16" font-weight="800" fill="#FFFFFF">${escXml(depDateShort)}</text>
  <text x="88" y="372" font-family="Arial, Helvetica, sans-serif" font-size="28" font-weight="800" fill="#FFFFFF">${escXml(outDepText)}${outSched.duration ? `<tspan fill="rgba(255,255,255,0.4)">  •  </tspan><tspan font-size="25" fill="#36CE66">${escXml(outSched.duration)}</tspan>` : ""}</text>
  <text x="88" y="404" font-family="Arial, Helvetica, sans-serif" font-size="19" font-weight="600" fill="#E2E8F0">${escXml(outboundAirline)}</text>

  <rect x="612" y="294" width="524" height="126" rx="16" fill="rgba(255,255,255,0.1)" stroke="rgba(196,181,253,0.48)" stroke-width="1.5"/>
  <text x="636" y="330" font-family="Arial, Helvetica, sans-serif" font-size="18" font-weight="800" fill="#DDD6FE">RETURN</text>
  <rect x="${rtRetPillX191}" y="308" width="${rtRetPillW191}" height="30" rx="15" fill="rgba(196,181,253,0.16)" stroke="rgba(196,181,253,0.45)" stroke-width="1"/>
  <text x="${rtRetPillX191 + rtRetPillW191 / 2}" y="329" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="16" font-weight="800" fill="#FFFFFF">${escXml(retDateShort)}</text>
  <text x="636" y="372" font-family="Arial, Helvetica, sans-serif" font-size="28" font-weight="800" fill="#FFFFFF">${escXml(retDepText)}${retSched.duration ? `<tspan fill="rgba(255,255,255,0.4)">  •  </tspan><tspan font-size="25" fill="#FCD34D">${escXml(retSched.duration)}</tspan>` : ""}</text>
  <text x="636" y="404" font-family="Arial, Helvetica, sans-serif" font-size="19" font-weight="600" fill="#E2E8F0">${escXml(returnAirline)}</text>`
    : `<!-- One-Way Option A: Timeline Strip with Official Origin & Destination Airport Names -->
  <rect x="64" y="264" width="1072" height="140" rx="16" fill="rgba(255,255,255,0.1)" stroke="rgba(255,255,255,0.2)" stroke-width="1.5"/>
  <text x="92" y="302" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="600" fill="#CBD5E1">${escXml(rawDateStr)}  •  One-way</text>
  <text x="92" y="350" font-family="Arial, Helvetica, sans-serif" font-size="36" font-weight="800" fill="#FFFFFF">${outSched.depTime ? `${escXml(outSched.depTime)}  <tspan font-size="26" fill="#6EE7B7">${escXml(originCode)}</tspan>` : `<tspan font-size="30" fill="#6EE7B7">${escXml(originCode)}</tspan>`}</text>
  <text x="92" y="384" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="600" fill="#E2E8F0">${escXml(rawOrigAirport)}</text>

  <text x="600" y="320" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="800" fill="#36CE66">${escXml(outSched.duration || rawStops)}</text>
  <line x1="418" y1="350" x2="578" y2="350" stroke="rgba(255,255,255,0.38)" stroke-width="2" stroke-dasharray="6 5"/>
  <g transform="translate(589 338)">
    <g transform="rotate(90 11 11)">
      <path d="M19.5 14.8v-1.8l-7.2-4.5V3.5a1.3 1.3 0 0 0-2.6 0v5l-7.2 4.5v1.8l7.2-2.2v4.9L7.9 18.8v1.4L11 19.3l3.1.9v-1.4l-1.8-1.3v-4.9l7.2 2.2z" fill="#36CE66"/>
    </g>
  </g>
  <line x1="622" y1="350" x2="782" y2="350" stroke="rgba(255,255,255,0.38)" stroke-width="2" stroke-dasharray="6 5"/>

  <text x="1108" y="302" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="600" fill="#CBD5E1">${escXml(fbPax)}</text>
  <text x="1108" y="350" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="34" font-weight="800" fill="#6EE7B7">${escXml(destCode)}</text>
  <text x="1108" y="384" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="600" fill="#E2E8F0">${escXml(rawDestAirport)}</text>`;

  const footerAirlineLabel = isRoundTrip ? "PASSENGERS" : "AIRLINE";
  const footerLeftVal = isRoundTrip ? fbPax : rawAirline;
  const footerLeftSize = isRoundTrip ? 28 : airlineFontSize;
  const footerPriceLabel = isRoundTrip ? "EST. ROUND-TRIP / ADULT" : "ESTIMATED FARE / ADULT";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0A192F"/>
      <stop offset="52%" stop-color="#1E1B4B"/>
      <stop offset="100%" stop-color="#0F172A"/>
    </linearGradient>
    <radialGradient id="aura1" cx="15%" cy="18%" r="45%">
      <stop offset="0%" stop-color="#8A2BE2" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#8A2BE2" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="aura2" cx="88%" cy="20%" r="45%">
      <stop offset="0%" stop-color="#FF7043" stop-opacity="0.5"/>
      <stop offset="100%" stop-color="#FF7043" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="aura3" cx="18%" cy="88%" r="45%">
      <stop offset="0%" stop-color="#065F46" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="#065F46" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#aura1)"/>
  <rect width="1200" height="630" fill="url(#aura2)"/>
  <rect width="1200" height="630" fill="url(#aura3)"/>

  <!-- Brand Mark -->
  <circle cx="88" cy="82" r="26" fill="rgba(255,255,255,0.12)" stroke="#36CE66" stroke-width="3"/>
  <path d="M74 96C77 93 79.5 90 83 86.5" stroke="#36CE66" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="3.4 3.4"/>
  <g transform="translate(61 53) scale(1.4) rotate(45 20 20)">
    <path d="M20 9.5C21.2 9.5 21.8 11 21.8 13V17.4L29 21.8C29.4 22.1 29.5 22.8 29.1 23.2C28.8 23.5 28.4 23.5 28 23.4L21.8 21.3V26L24.4 27.8V29.3L20 28.2L15.6 29.3V27.8L18.2 26V21.3L12 23.4C11.6 23.5 11.2 23.5 10.9 23.2C10.5 22.8 10.6 22.1 11 21.8L18.2 17.4V13C18.2 11 18.8 9.5 20 9.5Z" fill="#FFFFFF"/>
  </g>
  <text x="130" y="93" font-family="Arial, Helvetica, sans-serif" font-size="30" font-weight="300" letter-spacing="6" fill="#FFFFFF">FARE<tspan font-weight="800" fill="#36CE66">TARGET</tspan></text>

  <!-- Direct / Stops Pills -->
  ${rtPillSvg}
  <rect x="${stopsPillX}" y="54" width="${stopsPillW}" height="52" rx="26" fill="rgba(54,206,102,0.18)" stroke="#36CE66" stroke-width="2"/>
  <text x="${stopsTextX}" y="87" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="${stopsFontSize}" font-weight="700" fill="#D1FAE5">${escXml(rawStops)}</text>

  <!-- Hero City-to-City Headline -->
  <text x="${safeLeft}" y="${heroBaselineY}" font-family="Arial, Helvetica, sans-serif" font-size="${heroFontSize}" font-weight="800" fill="#FFFFFF">${escXml(rawOrigCity)}</text>
  <g transform="translate(${arrowCenterX} ${arrowCenterY})">
    <circle cx="0" cy="0" r="${arrowCircleR}" fill="rgba(54,206,102,0.2)" stroke="#36CE66" stroke-width="2.5"/>
    ${heroArrowSvg}
  </g>
  <text x="${destCityX}" y="${heroBaselineY}" font-family="Arial, Helvetica, sans-serif" font-size="${heroFontSize}" font-weight="800" fill="#FFFFFF">${escXml(rawDestCity)}</text>

  ${middleSvg}

  <!-- Dashed Boarding-Pass Divider -->
  <line x1="64" y1="436" x2="1136" y2="436" stroke="rgba(255,255,255,0.18)" stroke-width="2" stroke-dasharray="10 8"/>

  <!-- Bottom Row -->
  <text x="64" y="490" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="700" letter-spacing="1.2" fill="#94A3B8">${escXml(footerAirlineLabel)}</text>
  <text x="64" y="540" font-family="Arial, Helvetica, sans-serif" font-size="${footerLeftSize}" font-weight="700" fill="#FFFFFF">${escXml(footerLeftVal)}</text>

  <text x="1136" y="488" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="20" font-weight="700" letter-spacing="1" fill="#A7F3D0">${escXml(footerPriceLabel)}</text>
  <text x="1136" y="558" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="${priceFontSize}" font-weight="800" fill="#36CE66">${escXml(rawPrice)}</text>
</svg>`;

  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
