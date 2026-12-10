import type { InfographicSpec } from "@/lib/blog-types";
import { formatThaiShortDateCe } from "@/lib/i18n";

export type VisualLang = "th" | "en" | "de";

interface LocalizedPlace {
  th: string;
  en: string;
  thSlug: string;
  enSlug: string;
  isMacroOrCountry?: boolean;
}

const VISUAL_PLACE_MAP: Record<string, LocalizedPlace> = {
  "BKK,DMK": { th: "กรุงเทพฯ", en: "Bangkok", thSlug: "bangkok", enSlug: "bangkok", isMacroOrCountry: true },
  "BKK, DMK": { th: "กรุงเทพฯ", en: "Bangkok", thSlug: "bangkok", enSlug: "bangkok", isMacroOrCountry: true },
  METRO_BKK: { th: "กรุงเทพฯ", en: "Bangkok", thSlug: "bangkok", enSlug: "bangkok", isMacroOrCountry: true },
  BKK: { th: "สุวรรณภูมิ", en: "Bangkok Suvarnabhumi", thSlug: "bangkok-bkk", enSlug: "bangkok-bkk" },
  DMK: { th: "ดอนเมือง", en: "Bangkok Don Mueang", thSlug: "bangkok-dmk", enSlug: "bangkok-dmk" },
  CNX: { th: "เชียงใหม่", en: "Chiang Mai", thSlug: "chiang-mai", enSlug: "chiang-mai" },
  HKT: { th: "ภูเก็ต", en: "Phuket", thSlug: "phuket", enSlug: "phuket" },
  HDY: { th: "หาดใหญ่", en: "Hat Yai", thSlug: "hat-yai", enSlug: "hat-yai" },
  KBV: { th: "กระบี่", en: "Krabi", thSlug: "krabi", enSlug: "krabi" },
  CEI: { th: "เชียงราย", en: "Chiang Rai", thSlug: "chiang-rai", enSlug: "chiang-rai" },
  USM: { th: "เกาะสมุย", en: "Koh Samui", thSlug: "koh-samui", enSlug: "koh-samui" },
  UTH: { th: "อุดรธานี", en: "Udon Thani", thSlug: "udon-thani", enSlug: "udon-thani" },
  UBP: { th: "อุบลราชธานี", en: "Ubon Ratchathani", thSlug: "ubon-ratchathani", enSlug: "ubon-ratchathani" },
  KKC: { th: "ขอนแก่น", en: "Khon Kaen", thSlug: "khon-kaen", enSlug: "khon-kaen" },
  UTP: { th: "อู่ตะเภา", en: "U-Tapao", thSlug: "utapao", enSlug: "utapao" },

  COUNTRY_JP: { th: "ญี่ปุ่น", en: "Japan", thSlug: "japan", enSlug: "japan", isMacroOrCountry: true },
  COUNTRY_KR: { th: "เกาหลีใต้", en: "South Korea", thSlug: "south-korea", enSlug: "south-korea", isMacroOrCountry: true },
  COUNTRY_TW: { th: "ไต้หวัน", en: "Taiwan", thSlug: "taiwan", enSlug: "taiwan", isMacroOrCountry: true },
  COUNTRY_VN: { th: "เวียดนาม", en: "Vietnam", thSlug: "vietnam", enSlug: "vietnam", isMacroOrCountry: true },
  COUNTRY_SG: { th: "สิงคโปร์", en: "Singapore", thSlug: "singapore", enSlug: "singapore", isMacroOrCountry: true },
  COUNTRY_HK: { th: "ฮ่องกง", en: "Hong Kong", thSlug: "hong-kong", enSlug: "hong-kong", isMacroOrCountry: true },
  COUNTRY_CN: { th: "จีน", en: "China", thSlug: "china", enSlug: "china", isMacroOrCountry: true },
  COUNTRY_TH: { th: "ไทย", en: "Thailand", thSlug: "thailand", enSlug: "thailand", isMacroOrCountry: true },
  COUNTRY_FR: { th: "ฝรั่งเศส", en: "France", thSlug: "france", enSlug: "france", isMacroOrCountry: true },
  COUNTRY_GB: { th: "สหราชอาณาจักร", en: "United Kingdom", thSlug: "uk", enSlug: "uk", isMacroOrCountry: true },
  COUNTRY_UK: { th: "สหราชอาณาจักร", en: "United Kingdom", thSlug: "uk", enSlug: "uk", isMacroOrCountry: true },
  COUNTRY_CH: { th: "สวิตเซอร์แลนด์", en: "Switzerland", thSlug: "switzerland", enSlug: "switzerland", isMacroOrCountry: true },
  COUNTRY_DE: { th: "เยอรมนี", en: "Germany", thSlug: "germany", enSlug: "germany", isMacroOrCountry: true },
  COUNTRY_AU: { th: "ออสเตรเลีย", en: "Australia", thSlug: "australia", enSlug: "australia", isMacroOrCountry: true },
  COUNTRY_US: { th: "สหรัฐอเมริกา", en: "United States", thSlug: "usa", enSlug: "usa", isMacroOrCountry: true },

  METRO_TYO: { th: "โตเกียว", en: "Tokyo", thSlug: "tokyo", enSlug: "tokyo", isMacroOrCountry: true },
  METRO_OSA: { th: "โอซาก้า", en: "Osaka", thSlug: "osaka", enSlug: "osaka", isMacroOrCountry: true },
  METRO_SEL: { th: "โซล", en: "Seoul", thSlug: "seoul", enSlug: "seoul", isMacroOrCountry: true },

  NRT: { th: "โตเกียว นาริตะ", en: "Tokyo Narita", thSlug: "tokyo-narita", enSlug: "tokyo-narita" },
  HND: { th: "โตเกียว ฮาเนดะ", en: "Tokyo Haneda", thSlug: "tokyo-haneda", enSlug: "tokyo-haneda" },
  KIX: { th: "โอซาก้า", en: "Osaka", thSlug: "osaka-kix", enSlug: "osaka-kix" },
  ITM: { th: "โอซาก้า อิตามิ", en: "Osaka Itami", thSlug: "osaka-itm", enSlug: "osaka-itm" },
  FUK: { th: "ฟุกุโอกะ", en: "Fukuoka", thSlug: "fukuoka", enSlug: "fukuoka" },
  CTS: { th: "ซัปโปโร", en: "Sapporo", thSlug: "sapporo", enSlug: "sapporo" },
  NGO: { th: "นาโกย่า", en: "Nagoya", thSlug: "nagoya", enSlug: "nagoya" },
  OKA: { th: "โอกินาว่า", en: "Okinawa", thSlug: "okinawa", enSlug: "okinawa" },
  SDJ: { th: "เซนได", en: "Sendai", thSlug: "sendai", enSlug: "sendai" },
  KOJ: { th: "คาโกชิม่า", en: "Kagoshima", thSlug: "kagoshima", enSlug: "kagoshima" },

  ICN: { th: "โซล อินชอน", en: "Seoul Incheon", thSlug: "seoul-icn", enSlug: "seoul-icn" },
  GMP: { th: "โซล กิมโป", en: "Seoul Gimpo", thSlug: "seoul-gmp", enSlug: "seoul-gmp" },
  PUS: { th: "ปูซาน", en: "Busan", thSlug: "busan", enSlug: "busan" },
  CJU: { th: "เชจู", en: "Jeju", thSlug: "jeju", enSlug: "jeju" },

  TPE: { th: "ไทเป", en: "Taipei", thSlug: "taipei", enSlug: "taipei" },
  TSA: { th: "ไทเป ซงซาน", en: "Taipei Songshan", thSlug: "taipei-tsa", enSlug: "taipei-tsa" },
  KHH: { th: "เกาสง", en: "Kaohsiung", thSlug: "kaohsiung", enSlug: "kaohsiung" },
  RMQ: { th: "ไถจง", en: "Taichung", thSlug: "taichung", enSlug: "taichung" },

  HKG: { th: "ฮ่องกง", en: "Hong Kong", thSlug: "hong-kong", enSlug: "hong-kong" },
  MFM: { th: "มาเก๊า", en: "Macau", thSlug: "macau", enSlug: "macau" },
  SIN: { th: "สิงคโปร์", en: "Singapore", thSlug: "singapore", enSlug: "singapore" },
  DAD: { th: "ดานัง", en: "Da Nang", thSlug: "da-nang", enSlug: "da-nang" },
  HAN: { th: "ฮานอย", en: "Hanoi", thSlug: "hanoi", enSlug: "hanoi" },
  SGN: { th: "โฮจิมินห์", en: "Ho Chi Minh City", thSlug: "ho-chi-minh", enSlug: "ho-chi-minh" },
  PQC: { th: "ฟูก๊วก", en: "Phu Quoc", thSlug: "phu-quoc", enSlug: "phu-quoc" },
  CXR: { th: "ญาจาง", en: "Nha Trang", thSlug: "nha-trang", enSlug: "nha-trang" },
  KUL: { th: "กัวลาลัมเปอร์", en: "Kuala Lumpur", thSlug: "kuala-lumpur", enSlug: "kuala-lumpur" },
  PEN: { th: "ปีนัง", en: "Penang", thSlug: "penang", enSlug: "penang" },
  DPS: { th: "บาหลี", en: "Bali", thSlug: "bali", enSlug: "bali" },
  CGK: { th: "จาการ์ตา", en: "Jakarta", thSlug: "jakarta", enSlug: "jakarta" },
  MNL: { th: "มะนิลา", en: "Manila", thSlug: "manila", enSlug: "manila" },
  VTE: { th: "เวียงจันทน์", en: "Vientiane", thSlug: "vientiane", enSlug: "vientiane" },
  LPQ: { th: "หลวงพระบาง", en: "Luang Prabang", thSlug: "luang-prabang", enSlug: "luang-prabang" },
  PNH: { th: "พนมเปญ", en: "Phnom Penh", thSlug: "phnom-penh", enSlug: "phnom-penh" },
  RGN: { th: "ย่างกุ้ง", en: "Yangon", thSlug: "yangon", enSlug: "yangon" },

  PVG: { th: "เซี่ยงไฮ้", en: "Shanghai", thSlug: "shanghai", enSlug: "shanghai" },
  SHA: { th: "เซี่ยงไฮ้ หงเฉียว", en: "Shanghai Hongqiao", thSlug: "shanghai-sha", enSlug: "shanghai-sha" },
  PEK: { th: "ปักกิ่ง", en: "Beijing", thSlug: "beijing", enSlug: "beijing" },
  PKX: { th: "ปักกิ่ง ต้าซิง", en: "Beijing Daxing", thSlug: "beijing-pkx", enSlug: "beijing-pkx" },
  CAN: { th: "กวางโจว", en: "Guangzhou", thSlug: "guangzhou", enSlug: "guangzhou" },
  TFU: { th: "เฉิงตู", en: "Chengdu", thSlug: "chengdu", enSlug: "chengdu" },
  CTU: { th: "เฉิงตู", en: "Chengdu", thSlug: "chengdu", enSlug: "chengdu" },
  KMG: { th: "คุนหมิง", en: "Kunming", thSlug: "kunming", enSlug: "kunming" },
  SZX: { th: "เซินเจิ้น", en: "Shenzhen", thSlug: "shenzhen", enSlug: "shenzhen" },
  CKG: { th: "ฉงชิ่ง", en: "Chongqing", thSlug: "chongqing", enSlug: "chongqing" },
  HGH: { th: "หางโจว", en: "Hangzhou", thSlug: "hangzhou", enSlug: "hangzhou" },

  LHR: { th: "ลอนดอน", en: "London", thSlug: "london", enSlug: "london" },
  LGW: { th: "ลอนดอน แกตวิก", en: "London Gatwick", thSlug: "london-lgw", enSlug: "london-lgw" },
  CDG: { th: "ปารีส", en: "Paris", thSlug: "paris", enSlug: "paris" },
  ZRH: { th: "ซูริค", en: "Zurich", thSlug: "zurich", enSlug: "zurich" },
  FRA: { th: "แฟรงก์เฟิร์ต", en: "Frankfurt", thSlug: "frankfurt", enSlug: "frankfurt" },
  MUC: { th: "มิวนิก", en: "Munich", thSlug: "munich", enSlug: "munich" },
  MXP: { th: "มิลาน", en: "Milan", thSlug: "milan", enSlug: "milan" },
  FCO: { th: "โรม", en: "Rome", thSlug: "rome", enSlug: "rome" },
  AMS: { th: "อัมสเตอร์ดัม", en: "Amsterdam", thSlug: "amsterdam", enSlug: "amsterdam" },
  VIE: { th: "เวียนนา", en: "Vienna", thSlug: "vienna", enSlug: "vienna" },
  IST: { th: "อิสตันบูล", en: "Istanbul", thSlug: "istanbul", enSlug: "istanbul" },
  DXB: { th: "ดูไบ", en: "Dubai", thSlug: "dubai", enSlug: "dubai" },
  DOH: { th: "โดฮา", en: "Doha", thSlug: "doha", enSlug: "doha" },
  SYD: { th: "ซิดนีย์", en: "Sydney", thSlug: "sydney", enSlug: "sydney" },
  MEL: { th: "เมลเบิร์น", en: "Melbourne", thSlug: "melbourne", enSlug: "melbourne" },
  PER: { th: "เพิร์ท", en: "Perth", thSlug: "perth", enSlug: "perth" },
  AKL: { th: "โอ๊คแลนด์", en: "Auckland", thSlug: "auckland", enSlug: "auckland" },
  LAX: { th: "ลอสแอนเจลิส", en: "Los Angeles", thSlug: "los-angeles", enSlug: "los-angeles" },
  JFK: { th: "นิวยอร์ก", en: "New York", thSlug: "new-york", enSlug: "new-york" },
  SFO: { th: "ซานฟรานซิสโก", en: "San Francisco", thSlug: "san-francisco", enSlug: "san-francisco" },
  YVR: { th: "แวนคูเวอร์", en: "Vancouver", thSlug: "vancouver", enSlug: "vancouver" },
};

const RAW_EMOJI_PATTERN =
  /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\uFE0F]/gu;

export function stripVisualEmojis(text: string): string {
  return String(text || "")
    .replace(RAW_EMOJI_PATTERN, "")
    .replace(/➔/g, "→")
    .replace(/\s{2,}/g, " ")
    .trim();
}

const DE_PLACE_NAMES: Record<string, string> = {
  "BKK,DMK": "Bangkok",
  "BKK, DMK": "Bangkok",
  METRO_BKK: "Bangkok",
  BKK: "Suvarnabhumi",
  DMK: "Don Mueang",
  HKT: "Phuket",
  CNX: "Chiang Mai",
  TYO: "Tokio",
  METRO_TYO: "Tokio",
  NRT: "Tokio-Narita",
  HND: "Tokio-Haneda",
  METRO_OSA: "Osaka",
  KIX: "Osaka-Kansai",
  ICN: "Seoul-Incheon",
  SIN: "Singapur",
  HKG: "Hongkong",
  TPE: "Taipei",
  FRA: "Frankfurt",
  MUC: "München",
  ZRH: "Zürich",
  VIE: "Wien",
  BER: "Berlin",
  HAM: "Hamburg",
  DUS: "Düsseldorf",
  MXP: "Mailand",
  FCO: "Rom",
  IST: "Istanbul",
  DXB: "Dubai",
  DOH: "Doha",
  COUNTRY_TH: "Thailand",
  COUNTRY_JP: "Japan",
  COUNTRY_SG: "Singapur",
  COUNTRY_KR: "Südkorea",
  COUNTRY_TW: "Taiwan",
  COUNTRY_VN: "Vietnam",
  COUNTRY_HK: "Hongkong",
  COUNTRY_CN: "China",
  COUNTRY_DE: "Deutschland",
  COUNTRY_CH: "Schweiz",
  COUNTRY_AT: "Österreich",
  COUNTRY_FR: "Frankreich",
  COUNTRY_GB: "Vereinigtes Königreich",
  COUNTRY_UK: "Vereinigtes Königreich",
};

export function normalizeVisualLang(raw?: string | null): VisualLang {
  const clean = (raw || "").trim().toLowerCase();
  if (clean === "en") return "en";
  if (clean === "de") return "de";
  return "th";
}

export function localizePlaceLabel(
  rawCode: string,
  lang: VisualLang,
  opts?: { includeCode?: boolean }
): string {
  const clean = String(rawCode || "").trim().toUpperCase().replace(/\s*,\s*/g, ",");
  if (!clean) return "";

  const exact = VISUAL_PLACE_MAP[clean];
  if (exact) {
    const name =
      lang === "en" ? exact.en : lang === "de" ? DE_PLACE_NAMES[clean] || exact.en : exact.th;
    if (opts?.includeCode && !exact.isMacroOrCountry && /^[A-Z]{3}$/.test(clean)) {
      return `${name} (${clean})`;
    }
    return name;
  }

  // Handle combined comma codes like "BKK,DMK" or "NRT,HND"
  if (clean.includes(",")) {
    const parts = clean.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.every((p) => p === "BKK" || p === "DMK")) {
      return lang === "th" ? "กรุงเทพฯ" : "Bangkok";
    }
    if (parts.length > 0) {
      return parts.map((p) => localizePlaceLabel(p, lang)).join(" / ");
    }
  }

  return DE_PLACE_NAMES[clean] && lang === "de" ? DE_PLACE_NAMES[clean] : clean;
}

export function localizeStopsLabel(rawStops: string, lang: VisualLang): string {
  const s = stripVisualEmojis(rawStops).trim();
  const low = s.toLowerCase();

  if (!low) return lang === "en" ? "Direct" : lang === "de" ? "Direkt" : "บินตรง";
  if (low.includes("nonstop") || low.includes("direct") || s.includes("บินตรง")) {
    return lang === "th" ? "บินตรง" : "Nonstop";
  }
  if (/\b1\b/.test(low) || low.includes("1 stop") || s.includes("1 ครั้ง")) {
    return lang === "en" ? "1 stop" : lang === "de" ? "1 Stopp" : "ต่อเครื่อง 1 ครั้ง";
  }
  if (/\b2\b/.test(low) || low.includes("2 stop") || low.includes("2+") || s.includes("2 ครั้ง")) {
    return lang === "en" ? "2+ stops" : lang === "de" ? "2+ Stopps" : "ต่อเครื่อง 2+ ครั้ง";
  }
  if (low.includes("transit") || s.includes("ต่อเครื่อง") || s.includes("แวะพัก")) {
    return lang === "en" ? "1+ stop" : lang === "de" ? "Umstieg" : "ต่อเครื่อง";
  }
  return s;
}

export function formatVisualDate(isoDate: string, lang: VisualLang): string {
  const clean = String(isoDate || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  return formatThaiShortDateCe(clean, lang);
}

/**
 * Replaces raw internal system codes (BKK,DMK, COUNTRY_JP, METRO_TYO, Transit 1 stop, ISO dates,
 * Travelpayouts attribution, and emojis) in visual text so both newly generated and legacy saved
 * specs render natural, clean TH/EN/DE copy.
 */
export function sanitizeVisualCopy(input: string, lang: VisualLang): string {
  let out = stripVisualEmojis(input || "");
  if (!out) return "";

  // Remove Travelpayouts attribution if present
  if (/travelpayouts/i.test(out)) {
    return "faretarget.com";
  }

  // Replace raw system codes anywhere in copy
  out = out.replace(/\bBKK\s*[,/]\s*DMK\b/gi, lang === "th" ? "กรุงเทพฯ" : "Bangkok");
  out = out.replace(/\bMETRO_BKK\b/gi, lang === "th" ? "กรุงเทพฯ" : "Bangkok");
  out = out.replace(/\b(COUNTRY_[A-Z]{2}|METRO_[A-Z]{3})\b/gi, (m) =>
    localizePlaceLabel(m, lang)
  );

  // Replace standalone ISO dates (YYYY-MM-DD) with natural localized dates
  out = out.replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (m) => formatVisualDate(m, lang));

  // Normalize Transit / Direct strings inside sublabels
  out = out.replace(
    /\(?(?:Transit\s*\(?\s*1\s*Stop\s*\)?|1\s*Stop)\)?/gi,
    lang === "en" ? "1 stop" : lang === "de" ? "1 Stopp" : "ต่อเครื่อง 1 ครั้ง"
  );
  out = out.replace(
    /\(?(?:Transit\s*\(?\s*2\+?\s*Stops?\s*\)?|2\+?\s*Stops?)\)?/gi,
    lang === "en" ? "2+ stops" : lang === "de" ? "2+ Stopps" : "ต่อเครื่อง 2+ ครั้ง"
  );
  out = out.replace(
    /\(?(?:Direct\s*\(Nonstop\)|Nonstop|Direct\s*Flight)\)?/gi,
    lang === "th" ? "บินตรง" : "Nonstop"
  );
  out = out.replace(
    /\bTransit\b/gi,
    lang === "en" ? "1+ stop" : lang === "de" ? "Umstieg" : "ต่อเครื่อง"
  );

  return out.replace(/\s{2,}/g, " ").trim();
}

function normalizePlaceSegment(seg: string, lang: VisualLang): string {
  const clean = stripVisualEmojis(seg).trim();
  const upper = clean.toUpperCase();
  if (upper === "DMK" || /\(DMK\)$/i.test(clean)) {
    return lang === "en" ? "Bangkok (DMK)" : lang === "de" ? "Don Mueang (DMK)" : "ดอนเมือง (DMK)";
  }
  if (upper === "BKK" || /\(BKK\)$/i.test(clean)) {
    return lang === "en" ? "Bangkok (BKK)" : lang === "de" ? "Suvarnabhumi (BKK)" : "สุวรรณภูมิ (BKK)";
  }
  if (upper === "BKK,DMK" || upper === "BKK, DMK" || upper === "METRO_BKK") {
    return lang === "th" ? "กรุงเทพฯ" : "Bangkok";
  }
  if (/^[A-Z0-9_,]+$/.test(upper)) {
    return localizePlaceLabel(upper, lang, { includeCode: true });
  }
  return sanitizeVisualCopy(clean, lang);
}

function normalizeBarLabel(rawLabel: string, lang: VisualLang): string {
  const clean = stripVisualEmojis(rawLabel).trim();
  // Match route separators across system codes or localized Thai/English/German text
  const sepMatch = /^(.+?)\s*(?:→|->|➔|=>|—|–|\s+-\s+|\s+ไป\s+|\s+to\s+|\s+nach\s+)\s*(.+)$/i.exec(clean);
  if (sepMatch) {
    const leftClean = normalizePlaceSegment(sepMatch[1], lang);
    const rightClean = normalizePlaceSegment(sepMatch[2], lang);
    return `${leftClean} → ${rightClean}`;
  }
  const dualParens = /^(.+?\([A-Z]{3}\))\s+(.+?\([A-Z]{3}\).*)$/i.exec(clean);
  if (dualParens) {
    const leftClean = normalizePlaceSegment(dualParens[1], lang);
    const rightClean = normalizePlaceSegment(dualParens[2], lang);
    return `${leftClean} → ${rightClean}`;
  }
  return sanitizeVisualCopy(clean, lang);
}

export function splitRouteArrowParts(label: string): { origin: string; dest: string } | null {
  const clean = stripVisualEmojis(label).trim();
  const m = /^(.+?)\s*(?:→|->|➔|=>)\s*(.+)$/.exec(clean);
  if (!m) return null;
  const origin = m[1].trim();
  const dest = m[2].trim();
  if (!origin || !dest) return null;
  return { origin, dest };
}

export function buildInfographicSummaryCaption(params: {
  spec?: InfographicSpec;
  origin?: string;
  dest?: string;
  lowestPriceThb?: number | null;
  lang?: VisualLang;
}): string {
  const lang: VisualLang = normalizeVisualLang(params.lang);
  const origLabel =
    localizePlaceLabel(params.origin || "BKK,DMK", lang) ||
    (lang === "th" ? "กรุงเทพฯ" : "Bangkok");
  const destLabel =
    localizePlaceLabel(params.dest || "", lang) ||
    (lang === "en" ? "Destination" : lang === "de" ? "Reiseziel" : "ปลายทาง");

  const barPrices = Array.isArray(params.spec?.bars)
    ? params.spec!.bars.map((b) => Number(b.priceThb || 0)).filter((n) => n > 0)
    : [];
  const rawMinPrice =
    typeof params.lowestPriceThb === "number" && params.lowestPriceThb > 0
      ? params.lowestPriceThb
      : barPrices.length > 0
        ? Math.min(...barPrices)
        : null;
  const priceStr = rawMinPrice ? Math.round(rawMinPrice).toLocaleString("en-US") : "";

  if (params.spec?.template === "booking_checklist") {
    if (lang === "de") {
      return `Smarte Buchungs-Checkliste & Flugtipps für ${origLabel} → ${destLabel} auf faretarget.com`;
    }
    return lang === "en"
      ? `Smart booking checklist & flight planning tips for ${origLabel} → ${destLabel} from faretarget.com`
      : `สรุปเช็กลิสต์เตรียมตัวและทริคจองตั๋วเครื่องบิน ${origLabel} → ${destLabel} จาก faretarget.com`;
  }

  if (priceStr) {
    if (lang === "de") {
      const approxEur =
        rawMinPrice && rawMinPrice >= 2500
          ? Math.round(rawMinPrice * 0.027).toLocaleString("de-DE")
          : priceStr;
      return `Flugpreisvergleich ${origLabel} → ${destLabel} ab ca. ${approxEur} € auf faretarget.com`;
    }
    return lang === "en"
      ? `Flight fare comparison ${origLabel} → ${destLabel} starting from ${priceStr} THB on faretarget.com`
      : `สรุปเปรียบเทียบราคาตั๋วเครื่องบิน ${origLabel} → ${destLabel} เริ่มต้น ${priceStr} บาท จาก faretarget.com`;
  }

  if (lang === "de") {
    return `Routen- und Flughafen-Guide für ${origLabel} → ${destLabel} auf faretarget.com`;
  }
  return lang === "en"
    ? `Route & airport comparison guide for ${origLabel} → ${destLabel} on faretarget.com`
    : `สรุปเปรียบเทียบเส้นทางบินและสนามบิน ${origLabel} → ${destLabel} จาก faretarget.com`;
}

function normalizeBarSublabel(rawSub: string, lang: VisualLang): string {
  const clean = stripVisualEmojis(rawSub);
  // Pattern "Air Macau (Transit (1 Stop))" or "Air Macau • Transit 1 stop"
  const paren = /^(.+?)\s*\((.+)\)\s*$/.exec(clean);
  if (paren) {
    const airline = paren[1].trim();
    const inside = paren[2].replace(/[()]/g, "").trim();
    const localizedStop = localizeStopsLabel(inside, lang);
    return `${airline} • ${localizedStop}`;
  }
  if (clean.includes("•")) {
    const parts = clean.split("•").map((s) => s.trim()).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]} • ${localizeStopsLabel(parts.slice(1).join(" "), lang)}`;
    }
  }
  return sanitizeVisualCopy(clean, lang);
}

/**
 * Ensures any InfographicSpec (from AI, fallback, or legacy DB row) conforms cleanly
 * to the Dark Navy Brand SEO rules, zero Travelpayouts attribution, zero emojis,
 * and localized TH/EN human-readable wording.
 */
export function normalizeInfographicSpecForRender(
  spec: InfographicSpec,
  lang: VisualLang = "th"
): InfographicSpec {
  const cleanEyebrow = stripVisualEmojis(spec.eyebrow || "")
    .replace(/^FARETARGET\s+/i, "")
    .trim();

  const normalizedEyebrow =
    cleanEyebrow ||
    (spec.template === "fare_comparison"
      ? "PRICE RADAR"
      : spec.template === "booking_checklist"
        ? "SMART CHECKLIST"
        : "ROUTE COMPARISON");

  const normalizedBars = Array.isArray(spec.bars)
    ? spec.bars.map((b, idx) => ({
        ...b,
        label: normalizeBarLabel(b.label, lang),
        sublabel: normalizeBarSublabel(b.sublabel, lang),
        highlight: typeof b.highlight === "boolean" ? b.highlight : idx === 0,
      }))
    : undefined;

  return {
    ...spec,
    eyebrow: normalizedEyebrow,
    title: sanitizeVisualCopy(spec.title, lang),
    subtitle: sanitizeVisualCopy(spec.subtitle, lang),
    altText: sanitizeVisualCopy(spec.altText, lang),
    verdictLabel: sanitizeVisualCopy(spec.verdictLabel, lang),
    footerNote: "faretarget.com",
    bars: normalizedBars,
    steps: Array.isArray(spec.steps)
      ? spec.steps.map((s) => ({
          title: sanitizeVisualCopy(s.title, lang),
          detail: sanitizeVisualCopy(s.detail, lang),
        }))
      : undefined,
    leftColumn: spec.leftColumn
      ? {
          ...spec.leftColumn,
          badge: sanitizeVisualCopy(spec.leftColumn.badge, lang),
          title: normalizeBarLabel(spec.leftColumn.title, lang),
          subtitle: sanitizeVisualCopy(spec.leftColumn.subtitle, lang),
          priceTag: sanitizeVisualCopy(spec.leftColumn.priceTag, lang),
          points: (spec.leftColumn.points || []).map((p) => sanitizeVisualCopy(p, lang)),
        }
      : undefined,
    rightColumn: spec.rightColumn
      ? {
          ...spec.rightColumn,
          badge: sanitizeVisualCopy(spec.rightColumn.badge, lang),
          title: normalizeBarLabel(spec.rightColumn.title, lang),
          subtitle: sanitizeVisualCopy(spec.rightColumn.subtitle, lang),
          priceTag: sanitizeVisualCopy(spec.rightColumn.priceTag, lang),
          points: (spec.rightColumn.points || []).map((p) => sanitizeVisualCopy(p, lang)),
        }
      : undefined,
  };
}

/**
 * Generates an SEO-friendly filename prefix without raw codes like BKK,DMK or COUNTRY_JP.
 */
export function buildCleanSeoImageSlug(
  origin: string,
  dest: string,
  fallbackSlug = "faretarget-guide"
): string {
  const oKey = (origin || "").trim().toUpperCase().replace(/\s*,\s*/g, ",");
  const dKey = (dest || "").trim().toUpperCase().replace(/\s*,\s*/g, ",");
  const oSlug = VISUAL_PLACE_MAP[oKey]?.enSlug;
  const dSlug = VISUAL_PLACE_MAP[dKey]?.enSlug;
  if (oSlug && dSlug) {
    return `${oSlug}-to-${dSlug}`.slice(0, 64);
  }
  const clean = (fallbackSlug || "faretarget-guide")
    .toLowerCase()
    .replace(/country_|metro_/gi, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return clean.slice(0, 64) || "faretarget-guide";
}
