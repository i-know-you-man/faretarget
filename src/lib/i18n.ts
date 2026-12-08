import type { LangCode, SmartPlusDays, StopFilter } from "./types";

export const TRANSLATIONS = {
  th: {
    brandTagline: "ค้นหาตั๋วหลายเมือง • สแกนวันถูกสุด",
    heroTitle: "ค้นหาดีลตั๋วหลายเมืองด้วย FareTarget",
    heroSubtitle:
      "สแกนเปรียบเทียบเที่ยวบินหลายเมืองพร้อมกัน และตรวจเช็กวันเดินทางที่คุ้มที่สุดในคลิกเดียว",
    smartSearchTitle: "ค้นหาเที่ยวบินหลายเมือง (เทียบได้ 2 เส้นทาง)",
    smartSearchLabel: "สแกนวันใกล้เคียง:",
    hideSearch: "ย่อแถบค้นหา ▲",
    editSearch: "แก้ไขการค้นหา",
    rescan: "สแกนซ้ำ",
    fromOrigin: "จาก (ต้นทาง)",
    toDest: "ไป (ปลายทาง) *",
    originPlaceholder: "พิมพ์ชื่อประเทศ เมือง หรือรหัสสนามบิน...",
    destPlaceholder: "เลือกเมืองหรือสนามบินปลายทาง",
    depDate: "วันออกเดินทาง",
    retDate: "วันเดินทางกลับ",
    swapTooltip: "สลับต้นทาง-ปลายทาง",
    addFlight: "+ เพิ่มเที่ยวบินอื่น",
    maxFlightsReached: "เพิ่มครบจำนวนสูงสุดแล้ว",
    rowsUnit: "แถว",
    oneWay: "เที่ยวเดียว",
    roundTrip: "ไป-กลับ",
    allFlights: "ทุกเที่ยวบิน",
    directOnly: "บินตรงเท่านั้น",
    upToOneStop: "แวะพักไม่เกิน 1 ครั้ง",
    transitOnly: "ต่อเครื่อง",
    notifyLabel: "แจ้งเตือน",
    notifyHelp:
      "แจ้งเตือนบนเบราว์เซอร์พร้อมเสียงกระดิ่งเมื่อค้นหาราคาเสร็จสิ้น",
    searchCta: "ค้นหาตั๋วเครื่องบิน",
    searchingCta: "กำลังสแกนราคา...",
    cancelScan: "หยุดสแกน",
    adults: "ผู้ใหญ่",
    adultsSub: "อายุ 12 ปีขึ้นไป",
    children: "เด็ก",
    childrenSub: "อายุ 2–11 ปี",
    paxConfirm: "ยืนยัน",
    paxHint: "ปรับจำนวนผู้โดยสารแล้วกดยืนยัน",
    paxSummaryPrefix: "ผู้โดยสาร:",
    adultUnit: "ท่าน",
    paxUnit: "คน",
    subAirportsBtn: "สนามบินย่อย",
    subAirportsCompact: "ย่อย",
    resultsHeader: "ผลลัพธ์การค้นหา (เรียงจากราคาถูกที่สุด)",
    destinationsFound: "จุดหมายที่พบ",
    budgetLabel: "งบประมาณ:",
    metricCheapestRoute: "เส้นทางที่ถูกที่สุด",
    metricRefPrice: "ราคาประมาณ/ท่าน",
    metricTotalPax: "ประมาณการรวม",
    metricAirline: "สายการบินและเวลา",
    badgeBestValue: "คุ้มค่าที่สุด",
    badgeDirect: "บินตรง",
    badgeTransit: "ต่อเครื่อง",
    badgeNoDirect: "ไม่มีเที่ยวบินตรง",
    rankCheapestSingle: "ราคาถูกที่สุดในรายการค้นหานี้",
    rankCheapestSavePrefix: "ราคาถูกที่สุด (ประหยัดกว่าอันดับ 2 ถึง",
    rankNthPrefix: "ราคาถูกที่สุดอันดับ",
    shareBtn: "แชร์",
    shareSuccessToast: "✅ คัดลอกข้อความตั๋วแล้ว พร้อมแชร์ต่อได้ทันที!",
    separateLegs: "แยกขา",
    bundledRt: "จองรวมไป-กลับ",
    compareCallout: "ราคาข้างต้นเป็นค่าประมาณ — ดูราคาจริงได้ที่:",
    aviasalesDealCta: "เช็กราคาสด & ดีลถูกกว่าบน Aviasales",
    shareDealBtn: "แชร์ดีลนี้",
    previewShareMessage: "ดูตัวอย่างข้อความแชร์",
    tableTitle: "ตารางเปรียบเทียบราคาทั้งหมด",
    liveFilteredBadge: "กรองตามงบแบบเรียลไทม์",
    sortByCol: "เรียงตามคอลัมน์",
    sortOrder: "ลำดับการเรียง",
    sortAsc: "น้อยไปมาก",
    sortDesc: "มากไปน้อย",
    colRank: "อันดับ",
    colStatus: "สถานะ",
    colRoute: "เส้นทาง",
    colDestCity: "เมืองปลายทาง",
    colBestDate: "วันที่ถูกที่สุด",
    colStops: "จุดแวะพัก",
    colAirline: "สายการบิน",
    colTimes: "เวลาบิน",
    statusPriced: "✓ พบราคา",
    statusNoDirect: "⊘ ไม่มีเที่ยวบินตรง",
    statusNoFlights: "⊘ ไม่พบเที่ยวบิน",
    statusFailed: "✕ ไม่สำเร็จ",
    selectedCountPrefix: "เลือกแล้ว",
    tripsUnit: "เที่ยวบิน",
    lowestFrom: "ราคาเริ่มต้น",
    perPaxShort: "/ ท่าน",
    previewAllSummary: "ดูตัวอย่างข้อความรวม",
    shareLine: "แชร์เข้า LINE",
    copyText: "คัดลอกข้อความ",
    copiedSummaryToast: "✅ คัดลอกข้อความสรุปเรียบร้อยแล้ว!",
    saveCardImage: "บันทึกรูปการ์ด",
    zoomProof: "ขยายดูรายละเอียดการ์ด",
    priceDisclaimer:
      "* ราคาอ้างอิงต่อผู้ใหญ่ 1 ท่านจากแคชล่าสุดของระบบสแกน — กดปุ่ม Aviasales หรือ Google Flights เพื่อดูราคาสดและดีลถูกที่สุด ณ ปัจจุบัน",
    demoBanner:
      "โหมดทดสอบ (Demo Mode): กำลังแสดงราคาจำลองเพื่อทดสอบหน้าจอและ Logic บน Localhost — เมื่อใส่ TRAVELPAYOUTS_API_TOKEN จะดึงราคาจริงอัตโนมัติ",
    emptyBudgetWarning: "ไม่มีจุดหมายปลายทางที่ตรงกับช่วงงบประมาณที่เลือก",
    emptyInitialTip:
      "เลือกต้นทาง ปลายทาง และวันเดินทางด้านบน หรือกดเลือกทริปยอดฮิตเพื่อเริ่มสแกนราคาทันที",
  },
  en: {
    brandTagline: "MULTI-CITY FLIGHTS • SMART SCAN",
    heroTitle: "Find multi-city flight deals with FareTarget",
    heroSubtitle:
      "Scan and compare multi-city routes simultaneously to uncover the cheapest travel dates in one click",
    smartSearchTitle: "Multi-city flight search (compare 2 routes)",
    smartSearchLabel: "Smart Search:",
    hideSearch: "Hide Search ▲",
    editSearch: "Edit Search",
    rescan: "Rescan",
    fromOrigin: "FROM (ORIGIN)",
    toDest: "TO (DESTINATION) *",
    originPlaceholder: "Type country, city, or airport code...",
    destPlaceholder: "Select destination city or airport",
    depDate: "DEPARTURE DATE",
    retDate: "RETURN DATE",
    swapTooltip: "Swap origin and destination",
    addFlight: "+ Add another flight",
    maxFlightsReached: "Maximum rows reached",
    rowsUnit: "rows",
    oneWay: "One-Way",
    roundTrip: "Round-Trip",
    allFlights: "All Flights",
    directOnly: "Direct Flight Only",
    upToOneStop: "Up to 1 Stop",
    transitOnly: "Transit / Connecting",
    notifyLabel: "Notify",
    notifyHelp:
      "Play airport chime and send browser notification when flight scan completes",
    searchCta: "Search Flights",
    searchingCta: "Scanning fares...",
    cancelScan: "Stop Scan",
    adults: "Adults",
    adultsSub: "Age 12+",
    children: "Children",
    childrenSub: "Age 2–11",
    paxConfirm: "Confirm",
    paxHint: "Adjust passengers and click confirm",
    paxSummaryPrefix: "Passengers:",
    adultUnit: "Adult",
    paxUnit: "Pax",
    subAirportsBtn: "Airports",
    subAirportsCompact: "Sub",
    resultsHeader: "Search Results (Sorted by Lowest Price)",
    destinationsFound: "Destinations Found",
    budgetLabel: "Budget:",
    metricCheapestRoute: "#1 Cheapest Route",
    metricRefPrice: "Est. Price / Pax",
    metricTotalPax: "Est. Total",
    metricAirline: "Airline & Schedule",
    badgeBestValue: "Best Value",
    badgeDirect: "Direct (Nonstop)",
    badgeTransit: "Transit",
    badgeNoDirect: "No Direct Flight",
    rankCheapestSingle: "Cheapest Deal Found",
    rankCheapestSavePrefix: "Cheapest Deal (Save",
    rankNthPrefix: "Cheapest Rank #",
    shareBtn: "Share",
    shareSuccessToast: "✅ Ticket message copied to clipboard!",
    separateLegs: "Separate Legs",
    bundledRt: "Bundled RT",
    compareCallout: "Prices above are estimates — verify live fares on:",
    aviasalesDealCta: "Check Live & Lower Fares on Aviasales",
    shareDealBtn: "Share Deal",
    previewShareMessage: "Preview Share Message",
    tableTitle: "Sorted Price Comparison Table",
    liveFilteredBadge: "Live Filtered",
    sortByCol: "Sort By Column",
    sortOrder: "Sort Order",
    sortAsc: "Ascending",
    sortDesc: "Descending",
    colRank: "Rank",
    colStatus: "Status",
    colRoute: "Origin -> Dest",
    colDestCity: "Destination City",
    colBestDate: "Best Date(s)",
    colStops: "Stops",
    colAirline: "Airline",
    colTimes: "Flight Times",
    statusPriced: "✓ Priced",
    statusNoDirect: "⊘ No Direct Flight",
    statusNoFlights: "⊘ No Flights",
    statusFailed: "✕ Failed",
    selectedCountPrefix: "Selected",
    tripsUnit: "trips",
    lowestFrom: "Lowest from",
    perPaxShort: "/ pax",
    previewAllSummary: "Preview Summary",
    shareLine: "Share to LINE",
    copyText: "Copy Text",
    copiedSummaryToast: "✅ Copied summary to clipboard!",
    saveCardImage: "Save Card Image",
    zoomProof: "View full deal card",
    priceDisclaimer:
      "* Reference fare per adult from recent scan cache — click Aviasales or Google Flights to verify current live lowest prices.",
    demoBanner:
      "Localhost Demo Mode: Showing realistic simulated fares for UI & logic testing. Add TRAVELPAYOUTS_API_TOKEN to fetch live API prices.",
    emptyBudgetWarning: "No priced destinations match the selected budget range.",
    emptyInitialTip:
      "Choose your origin, destination, and travel date above or click a popular route preset to scan fares.",
  },
} as const;

export function getT(lang: LangCode) {
  return TRANSLATIONS[lang] || TRANSLATIONS.th;
}

export function getStopFilterLabel(stopFilter: StopFilter, lang: LangCode): string {
  const tr = getT(lang);
  switch (stopFilter) {
    case "Direct Flight Only (Nonstop)":
      return tr.directOnly;
    case "Up to 1 Stop":
      return tr.upToOneStop;
    case "Transit / Connecting Flights":
      return tr.transitOnly;
    case "All Flights":
    default:
      return tr.allFlights;
  }
}

const SHORT_MONTHS_TH = [
  "",
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const SHORT_MONTHS_EN = [
  "",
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

const FULL_MONTHS_TH = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

const FULL_MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function parseIsoParts(isoDate: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((isoDate || "").trim());
  if (!m) return null;
  return {
    year: Number(m[1]),
    month: Number(m[2]),
    day: Number(m[3]),
  };
}

function shiftIsoDays(isoDate: string, days: number): string {
  const parts = parseIsoParts(isoDate);
  if (!parts) return isoDate;
  const dt = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function formatThaiShortDateCe(isoDate: string, lang: LangCode): string {
  const parts = parseIsoParts(isoDate);
  if (!parts) return isoDate;
  const label =
    (lang === "th" ? SHORT_MONTHS_TH : SHORT_MONTHS_EN)[parts.month] ||
    String(parts.month);
  return `${parts.day} ${label} ${parts.year}`;
}

export function formatMonthYearHeader(
  year: number,
  monthIndex0: number,
  lang: LangCode
): string {
  const name =
    (lang === "th" ? FULL_MONTHS_TH : FULL_MONTHS_EN)[monthIndex0] ||
    String(monthIndex0 + 1);
  return `${name} ${year}`;
}

export function formatFlexBadgeLabel(plusDays: SmartPlusDays, lang: LangCode): string {
  if (plusDays <= 0) {
    return lang === "th" ? "ตรงเป๊ะ" : "Exact";
  }
  if (lang === "th") {
    return `+${plusDays} วัน`;
  }
  return plusDays === 1 ? "+1 day" : `+${plusDays} days`;
}

export function formatEstimatedDateRange(
  startIso: string,
  plusDays: SmartPlusDays,
  lang: LangCode
): string {
  const start = parseIsoParts(startIso);
  if (!start) return startIso;
  if (plusDays <= 0) {
    return formatThaiShortDateCe(startIso, lang);
  }
  const endIso = shiftIsoDays(startIso, plusDays);
  const end = parseIsoParts(endIso);
  if (!end) return formatThaiShortDateCe(startIso, lang);

  const months = lang === "th" ? SHORT_MONTHS_TH : SHORT_MONTHS_EN;
  const m1 = months[start.month] || String(start.month);
  const m2 = months[end.month] || String(end.month);

  if (start.year === end.year && start.month === end.month) {
    return `${start.day} – ${end.day} ${m1} ${start.year}`;
  }
  if (start.year === end.year) {
    return `${start.day} ${m1} – ${end.day} ${m2} ${start.year}`;
  }
  return `${start.day} ${m1} ${start.year} – ${end.day} ${m2} ${end.year}`;
}

export function formatShortMonthSpan(
  startIso: string,
  plusDays: SmartPlusDays,
  lang: LangCode
): string {
  const start = parseIsoParts(startIso);
  if (!start) return startIso;
  const months = lang === "th" ? SHORT_MONTHS_TH : SHORT_MONTHS_EN;
  const m1 = months[start.month] || String(start.month);
  if (plusDays <= 0) {
    return `${start.day} ${m1}`;
  }
  const endIso = shiftIsoDays(startIso, plusDays);
  const end = parseIsoParts(endIso);
  if (!end) return `${start.day} ${m1}`;
  const m2 = months[end.month] || String(end.month);
  if (start.month === end.month) {
    return `${start.day}–${end.day} ${m1}`;
  }
  return `${start.day} ${m1}–${end.day} ${m2}`;
}

export function formatTimeAgo(isoOrDateTime: string, lang: LangCode): string {
  if (!isoOrDateTime) return "";
  const ts = Date.parse(isoOrDateTime.replace(" ", "T") + (isoOrDateTime.includes("T") ? "" : "+07:00"));
  if (!Number.isFinite(ts)) return "";
  const seconds = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (seconds < 60) return "";
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return lang === "th" ? `${mins} นาทีที่แล้ว` : `${mins} mins ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return lang === "th" ? `${hrs} ชั่วโมงที่แล้ว` : `${hrs} hrs ago`;
  const days = Math.floor(hrs / 24);
  return lang === "th" ? `${days} วันที่แล้ว` : `${days} days ago`;
}
