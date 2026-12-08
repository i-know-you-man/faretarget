import { formatThaiShortDateCe } from "@/lib/i18n";
import type { SmartPlusDays, TripType } from "@/lib/types";
import { addDaysIso, getBangkokTodayIso, isValidIsoDate } from "@/lib/validation";

export interface ParsedGroupQuestion {
  rawQuestion: string;
  origin: string;
  originLabelTh: string;
  dest: string;
  destLabelTh: string;
  depDate: string;
  altDepDate?: string | null;
  retDate: string | null;
  tripType: TripType;
  adults: number;
  children: number;
  plusDays: SmartPlusDays;
  suggestedPlusDays?: SmartPlusDays;
  parsedBy: "gemini" | "smart_thai_parser";
  notes: string;
  hasDetectedRoute?: boolean;
  hasDetectedDepDate?: boolean;
  hasDetectedRetDate?: boolean;
  needsAiFallback?: boolean;
}

export interface PlaceKeywordEntry {
  keywords: string[];
  code: string;
  labelTh: string;
  isThailand?: boolean;
}

/**
 * Comprehensive Thai & International airport/city/country dictionary
 * Supports both origins and destinations (any Thai province or foreign city/country).
 */
export const PLACE_KEYWORD_MAP: PlaceKeywordEntry[] = [
  // Thailand hubs & provinces
  { keywords: ["สุวรรณภูมิ", "bkk"], code: "BKK", labelTh: "สุวรรณภูมิ (BKK)", isThailand: true },
  { keywords: ["ดอนเมือง", "dmk"], code: "DMK", labelTh: "ดอนเมือง (DMK)", isThailand: true },
  { keywords: ["กรุงเทพฯ", "กรุงเทพ", "กทม", "ประเทศไทย", "กลับไทย", "มาไทย", "เข้าไทย", "เมืองไทย", "bangkok", "thailand"], code: "BKK,DMK", labelTh: "กรุงเทพฯ", isThailand: true },
  { keywords: ["เชียงใหม่", "chiang mai", "cnx"], code: "CNX", labelTh: "เชียงใหม่", isThailand: true },
  { keywords: ["ภูเก็ต", "phuket", "hkt"], code: "HKT", labelTh: "ภูเก็ต", isThailand: true },
  { keywords: ["หาดใหญ่", "สงขลา", "hat yai", "hdy"], code: "HDY", labelTh: "หาดใหญ่", isThailand: true },
  { keywords: ["กระบี่", "krabi", "kbv"], code: "KBV", labelTh: "กระบี่", isThailand: true },
  { keywords: ["เชียงราย", "chiang rai", "cei"], code: "CEI", labelTh: "เชียงราย", isThailand: true },
  { keywords: ["ขอนแก่น", "khon kaen", "kkc"], code: "KKC", labelTh: "ขอนแก่น", isThailand: true },
  { keywords: ["อุดรธานี", "อุดร", "udon thani", "uth"], code: "UTH", labelTh: "อุดรธานี", isThailand: true },
  { keywords: ["อุบลราชธานี", "อุบล", "ubon ratchathani", "ubp"], code: "UBP", labelTh: "อุบลราชธานี", isThailand: true },
  { keywords: ["สุราษฎร์ธานี", "สุราษฎร์", "surat thani", "urt"], code: "URT", labelTh: "สุราษฎร์ธานี", isThailand: true },
  { keywords: ["เกาะสมุย", "สมุย", "samui", "usm"], code: "USM", labelTh: "เกาะสมุย", isThailand: true },
  { keywords: ["อู่ตะเภา", "พัทยา", "ระยอง", "u-tapao", "utapao", "pattaya", "utp"], code: "UTP", labelTh: "อู่ตะเภา (พัทยา)", isThailand: true },
  { keywords: ["นครศรีธรรมราช", "นครศรี", "nakhon si thammarat", "nst"], code: "NST", labelTh: "นครศรีธรรมราช", isThailand: true },
  { keywords: ["พิษณุโลก", "phitsanulok", "phs"], code: "PHS", labelTh: "พิษณุโลก", isThailand: true },
  { keywords: ["ตรัง", "trang", "tst"], code: "TST", labelTh: "ตรัง", isThailand: true },
  { keywords: ["น่าน", "nan", "nnt"], code: "NNT", labelTh: "น่าน", isThailand: true },

  // East Asia
  { keywords: ["ฮ่องกง", "hong kong", "hongkong", "hkg"], code: "HKG", labelTh: "ฮ่องกง" },
  { keywords: ["นาริตะ", "narita", "nrt"], code: "NRT", labelTh: "โตเกียว นาริตะ (NRT)" },
  { keywords: ["ฮาเนดะ", "haneda", "hnd"], code: "HND", labelTh: "โตเกียว ฮาเนดะ (HND)" },
  { keywords: ["โตเกียว", "tokyo", "metro_tyo"], code: "METRO_TYO", labelTh: "โตเกียว" },
  { keywords: ["โอซาก้า", "โอซากา", "คันไซ", "เกียวโต", "osaka", "kansai", "kix", "itm", "metro_osa"], code: "METRO_OSA", labelTh: "โอซาก้า" },
  { keywords: ["ฟุกุโอกะ", "ฟูกูโอกะ", "fukuoka", "fuk"], code: "FUK", labelTh: "ฟุกุโอกะ" },
  { keywords: ["ซัปโปโร", "ฮอกไกโด", "sapporo", "hokkaido", "cts"], code: "CTS", labelTh: "ซัปโปโร (ฮอกไกโด)" },
  { keywords: ["นาโกย่า", "นาโกยา", "nagoya", "ngo"], code: "NGO", labelTh: "นาโกย่า" },
  { keywords: ["โอกินาว่า", "โอกินาวา", "okinawa", "oka"], code: "OKA", labelTh: "โอกินาว่า" },
  { keywords: ["ญี่ปุ่น", "japan"], code: "METRO_TYO", labelTh: "ญี่ปุ่น (โตเกียว)" },
  { keywords: ["โซล", "อินชอน", "เกาหลีใต้", "เกาหลี", "seoul", "incheon", "korea", "icn", "gmp"], code: "ICN", labelTh: "โซล (เกาหลีใต้)" },
  { keywords: ["ปูซาน", "พูซาน", "busan", "pus"], code: "PUS", labelTh: "ปูซาน" },
  { keywords: ["เชจู", "เจจู", "jeju", "cju"], code: "CJU", labelTh: "เชจู" },
  { keywords: ["ไทเป", "ไต้หวัน", "เถาหยวน", "taipei", "taiwan", "tpe", "tsa"], code: "TPE", labelTh: "ไทเป (ไต้หวัน)" },
  { keywords: ["เกาสง", "kaohsiung", "khh"], code: "KHH", labelTh: "เกาสง" },
  { keywords: ["มาเก๊า", "macau", "macao", "mfm"], code: "MFM", labelTh: "มาเก๊า" },

  // China
  { keywords: ["เซี่ยงไฮ้", "shanghai", "pvg", "sha"], code: "PVG", labelTh: "เซี่ยงไฮ้" },
  { keywords: ["ปักกิ่ง", "beijing", "pek", "pkx"], code: "PEK", labelTh: "ปักกิ่ง" },
  { keywords: ["กวางโจว", "กว่างโจว", "guangzhou", "can"], code: "CAN", labelTh: "กวางโจว" },
  { keywords: ["เฉิงตู", "chengdu", "tfu", "ctu"], code: "TFU", labelTh: "เฉิงตู" },
  { keywords: ["คุนหมิง", "kunming", "kmg"], code: "KMG", labelTh: "คุนหมิง" },
  { keywords: ["เซินเจิ้น", "เสิ่นเจิ้น", "shenzhen", "szx"], code: "SZX", labelTh: "เซินเจิ้น" },
  { keywords: ["ฉงชิ่ง", "จุงกิง", "chongqing", "ckg"], code: "CKG", labelTh: "ฉงชิ่ง" },
  { keywords: ["หางโจว", "hangzhou", "hgh"], code: "HGH", labelTh: "หางโจว" },
  { keywords: ["ซีอาน", "xi'an", "xian", "xiy"], code: "XIY", labelTh: "ซีอาน" },

  // Southeast Asia
  { keywords: ["สิงคโปร์", "singapore", "sin"], code: "SIN", labelTh: "สิงคโปร์" },
  { keywords: ["ดานัง", "da nang", "danang", "dad"], code: "DAD", labelTh: "ดานัง (เวียดนาม)" },
  { keywords: ["ฮานอย", "hanoi", "han"], code: "HAN", labelTh: "ฮานอย (เวียดนาม)" },
  { keywords: ["โฮจิมินห์", "ไซง่อน", "ho chi minh", "saigon", "sgn"], code: "SGN", labelTh: "โฮจิมินห์" },
  { keywords: ["ฟูก๊วก", "ฟูโกว๊ก", "phu quoc", "pqc"], code: "PQC", labelTh: "ฟูก๊วก" },
  { keywords: ["ญาจาง", "nha trang", "cxr"], code: "CXR", labelTh: "ญาจาง" },
  { keywords: ["เวียดนาม", "vietnam"], code: "DAD", labelTh: "เวียดนาม (ดานัง)" },
  { keywords: ["กัวลาลัมเปอร์", "มาเลเซีย", "kuala lumpur", "malaysia", "kul"], code: "KUL", labelTh: "กัวลาลัมเปอร์" },
  { keywords: ["ปีนัง", "penang", "pen"], code: "PEN", labelTh: "ปีนัง" },
  { keywords: ["บาหลี", "เดนปาซาร์", "bali", "dps"], code: "DPS", labelTh: "บาหลี" },
  { keywords: ["จาการ์ตา", "อินโดนีเซีย", "jakarta", "cgk"], code: "CGK", labelTh: "จาการ์ตา" },
  { keywords: ["มะนิลา", "ฟิลิปปินส์", "manila", "mnl"], code: "MNL", labelTh: "มะนิลา" },
  { keywords: ["เวียงจันทน์", "ลาว", "vientiane", "vte"], code: "VTE", labelTh: "เวียงจันทน์" },
  { keywords: ["หลวงพระบาง", "luang prabang", "lpq"], code: "LPQ", labelTh: "หลวงพระบาง" },
  { keywords: ["พนมเปญ", "กัมพูชา", "phnom penh", "pnh"], code: "PNH", labelTh: "พนมเปญ" },
  { keywords: ["ย่างกุ้ง", "พม่า", "เมียนมา", "yangon", "rgn"], code: "RGN", labelTh: "ย่างกุ้ง" },

  // Europe, Middle East, Oceania, Americas
  { keywords: ["ลอนดอน", "อังกฤษ", "สหราชอาณาจักร", "london", "uk", "lhr", "lgw"], code: "LHR", labelTh: "ลอนดอน" },
  { keywords: ["ปารีส", "ฝรั่งเศส", "paris", "france", "cdg"], code: "CDG", labelTh: "ปารีส" },
  { keywords: ["ซูริค", "สวิตเซอร์แลนด์", "สวิส", "zurich", "switzerland", "zrh"], code: "ZRH", labelTh: "ซูริค" },
  { keywords: ["แฟรงก์เฟิร์ต", "เยอรมนี", "เยอรมัน", "frankfurt", "germany", "fra"], code: "FRA", labelTh: "แฟรงก์เฟิร์ต" },
  { keywords: ["มิวนิก", "มิวนิค", "munich", "muc"], code: "MUC", labelTh: "มิวนิก" },
  { keywords: ["มิลาน", "อิตาลี", "milan", "italy", "mxp"], code: "MXP", labelTh: "มิลาน" },
  { keywords: ["โรม", "rome", "fco"], code: "FCO", labelTh: "โรม" },
  { keywords: ["อัมสเตอร์ดัม", "เนเธอร์แลนด์", "amsterdam", "ams"], code: "AMS", labelTh: "อัมสเตอร์ดัม" },
  { keywords: ["เวียนนา", "ออสเตรีย", "vienna", "vie"], code: "VIE", labelTh: "เวียนนา" },
  { keywords: ["อิสตันบูล", "ตุรกี", "istanbul", "turkey", "ist"], code: "IST", labelTh: "อิสตันบูล" },
  { keywords: ["ดูไบ", "dubai", "dxb"], code: "DXB", labelTh: "ดูไบ" },
  { keywords: ["โดฮา", "การ์ตาร์", "กาตาร์", "doha", "doh"], code: "DOH", labelTh: "โดฮา" },
  { keywords: ["เดลี", "อินเดีย", "delhi", "india", "del"], code: "DEL", labelTh: "นิวเดลี" },
  { keywords: ["มุมไบ", "mumbai", "bom"], code: "BOM", labelTh: "มุมไบ" },
  { keywords: ["ซิดนีย์", "ออสเตรเลีย", "sydney", "australia", "syd"], code: "SYD", labelTh: "ซิดนีย์" },
  { keywords: ["เมลเบิร์น", "melbourne", "mel"], code: "MEL", labelTh: "เมลเบิร์น" },
  { keywords: ["เพิร์ท", "perth", "per"], code: "PER", labelTh: "เพิร์ท" },
  { keywords: ["โอ๊คแลนด์", "นิวซีแลนด์", "auckland", "new zealand", "akl"], code: "AKL", labelTh: "โอ๊คแลนด์" },
  { keywords: ["ลอสแอนเจลิส", "แอลเอ", "อเมริกา", "los angeles", "lax"], code: "LAX", labelTh: "ลอสแอนเจลิส" },
  { keywords: ["นิวยอร์ก", "new york", "jfk"], code: "JFK", labelTh: "นิวยอร์ก" },
  { keywords: ["ซานฟรานซิสโก", "san francisco", "sfo"], code: "SFO", labelTh: "ซานฟรานซิสโก" },
  { keywords: ["แวนคูเวอร์", "แคนาดา", "vancouver", "canada", "yvr"], code: "YVR", labelTh: "แวนคูเวอร์" },
];

const THAI_MONTH_MAP: Array<{ patterns: string[]; month: number }> = [
  { patterns: ["มกราคม", "มกรา", "ม.ค.", "ม.ค", "มค", "january", "jan"], month: 1 },
  { patterns: ["กุมภาพันธ์", "กุมภา", "ก.พ.", "ก.พ", "กพ", "february", "feb"], month: 2 },
  { patterns: ["มีนาคม", "มีนา", "มี.ค.", "มี.ค", "มีค", "march", "mar"], month: 3 },
  { patterns: ["เมษายน", "เมษา", "เม.ย.", "เม.ย", "เมย", "สงกรานต์", "april", "apr"], month: 4 },
  { patterns: ["พฤษภาคม", "พฤษภา", "พ.ค.", "พ.ค", "พค", "may"], month: 5 },
  { patterns: ["มิถุนายน", "มิถุนา", "มิ.ย.", "มิ.ย", "มิย", "june", "jun"], month: 6 },
  { patterns: ["กรกฎาคม", "กรกฎา", "ก.ค.", "ก.ค", "กค", "july", "jul"], month: 7 },
  { patterns: ["สิงหาคม", "สิงหา", "ส.ค.", "ส.ค", "สค", "august", "aug"], month: 8 },
  { patterns: ["กันยายน", "กันยา", "ก.ย.", "ก.ย", "กย", "september", "sep"], month: 9 },
  { patterns: ["ตุลาคม", "ตุลา", "ต.ค.", "ต.ค", "ตค", "october", "oct"], month: 10 },
  { patterns: ["พฤศจิกายน", "พฤศจิกา", "พ.ย.", "พ.ย", "พย", "november", "nov"], month: 11 },
  { patterns: ["ธันวาคม", "ธันวา", "ธ.ค.", "ธ.ค", "ธค", "ปีใหม่", "december", "dec"], month: 12 },
];

function resolveMonthToken(token: string): number | null {
  const low = (token || "").trim().toLowerCase();
  if (!low) return null;
  for (const tm of THAI_MONTH_MAP) {
    if (tm.patterns.some((p) => low.includes(p))) {
      return tm.month;
    }
  }
  return null;
}

export function resolvePlaceLabelTh(code: string): string {
  const clean = (code || "").trim().toUpperCase();
  if (!clean) return "";
  if (clean === "BKK,DMK" || clean === "BKK, DMK") return "กรุงเทพฯ (BKK/DMK)";
  const found = PLACE_KEYWORD_MAP.find((p) => p.code.toUpperCase() === clean);
  if (found) return found.labelTh;
  return clean;
}

function normalizeYear(rawYearStr: string | undefined, targetMonth: number, todayIso: string): number {
  const [curY, curM] = todayIso.split("-").map(Number);
  if (!rawYearStr) {
    return targetMonth < curM ? curY + 1 : curY;
  }
  const n = Number(rawYearStr);
  if (!Number.isFinite(n)) return curY;

  if (n >= 2500) return n - 543;
  if (n >= 2024 && n <= 2035) return n;
  if (n >= 67 && n <= 85) return n + 2500 - 543;
  if (n >= 24 && n <= 35) return 2000 + n;
  return curY;
}

function pad2(n: number): string {
  return String(Math.max(1, n)).padStart(2, "0");
}

function clampValidIso(year: number, month: number, day: number, fallbackIso: string): string {
  const m = Math.max(1, Math.min(12, month));
  const maxDaysInMonth = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const d = Math.max(1, Math.min(maxDaysInMonth, day));
  const candidate = `${year}-${pad2(m)}-${pad2(d)}`;
  return isValidIsoDate(candidate) ? candidate : fallbackIso;
}

/**
 * Resolves a day + month (with optional year) to the next upcoming valid date >= todayIso.
 */
function resolveUpcomingMonthDayDate(
  day: number,
  month: number,
  rawYearStr: string | undefined,
  todayIso: string,
  fallbackIso: string
): string {
  if (rawYearStr) {
    const yr = normalizeYear(rawYearStr, month, todayIso);
    return clampValidIso(yr, month, day, fallbackIso);
  }
  const curY = Number(todayIso.slice(0, 4));
  const candidateThisYear = clampValidIso(curY, month, day, fallbackIso);
  if (candidateThisYear >= todayIso) {
    return candidateThisYear;
  }
  return clampValidIso(curY + 1, month, day, fallbackIso);
}

/**
 * Resolves a return day + month relative to depIso, automatically rolling year forward if chronologically earlier.
 */
function resolveReturnMonthDayAfterDep(
  day: number,
  month: number,
  rawYearStr: string | undefined,
  depIso: string,
  todayIso: string
): string {
  const fallbackRet = addDaysIso(depIso, 3);
  if (rawYearStr) {
    const yr = normalizeYear(rawYearStr, month, todayIso);
    return clampValidIso(yr, month, day, fallbackRet);
  }
  let yr = Number(depIso.slice(0, 4));
  let candidate = clampValidIso(yr, month, day, fallbackRet);
  if (candidate < depIso) {
    yr += 1;
    candidate = clampValidIso(yr, month, day, fallbackRet);
  }
  return candidate;
}

function classifyClauseRole(rawText: string, matchIndex: number): "dep" | "ret" | "unknown" {
  const lineStart = rawText.lastIndexOf("\n", Math.max(0, matchIndex - 1)) + 1;
  const snippet = rawText.slice(Math.max(lineStart, matchIndex - 32), matchIndex).toLowerCase();
  const hasRet = /(?:ขากลับ|วันกลับ|กลับ|return|inbound|ret)\b/.test(snippet);
  const hasDep = /(?:ขาไป|วันไป|ออกเดินทาง|ไป|depart|outbound|out)\b/.test(snippet);
  if (hasRet && !hasDep) return "ret";
  if (hasDep && !hasRet) return "dep";
  if (hasRet && hasDep) {
    const lastRet = Math.max(
      snippet.lastIndexOf("กลับ"),
      snippet.lastIndexOf("return"),
      snippet.lastIndexOf("inbound")
    );
    const lastDep = Math.max(
      snippet.lastIndexOf("ขาไป"),
      snippet.lastIndexOf("ออกเดินทาง"),
      snippet.lastIndexOf("depart"),
      snippet.lastIndexOf("ไป")
    );
    return lastRet >= lastDep ? "ret" : "dep";
  }
  return "unknown";
}

/**
 * Resolves a day-of-month without a month name (e.g. "30", "31", "15") to the nearest upcoming date >= todayIso.
 */
function resolveUpcomingDayOfMonth(day: number, todayIso: string, fallbackIso: string): string {
  if (day < 1 || day > 31) return fallbackIso;
  const [curY, curM, curD] = todayIso.split("-").map(Number);

  // Try current month if day >= today and valid in current month
  const daysInCurMonth = new Date(Date.UTC(curY, curM, 0)).getUTCDate();
  if (day >= curD && day <= daysInCurMonth) {
    return `${curY}-${pad2(curM)}-${pad2(day)}`;
  }

  // Otherwise roll to next month (and skip months that don't have day 31, etc.)
  let y = curY;
  let m = curM;
  for (let i = 0; i < 4; i++) {
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    const maxD = new Date(Date.UTC(y, m, 0)).getUTCDate();
    if (day <= maxD) {
      return `${y}-${pad2(m)}-${pad2(day)}`;
    }
  }
  return fallbackIso;
}

/**
 * Resolves a return day-of-month (e.g. "ขากลับวันที่ 3") relative to depIso.
 * If retDay < depDay (e.g. dep=30 Dec, ret=3), automatically rolls to the next month (3 Jan)!
 */
function resolveReturnDayAfterDep(retDay: number, depIso: string): string {
  if (retDay < 1 || retDay > 31) return addDaysIso(depIso, 3);
  const [depY, depM, depD] = depIso.split("-").map(Number);

  if (retDay >= depD) {
    const maxD = new Date(Date.UTC(depY, depM, 0)).getUTCDate();
    if (retDay <= maxD) {
      return `${depY}-${pad2(depM)}-${pad2(retDay)}`;
    }
  }

  // Roll to next month
  let y = depY;
  let m = depM + 1;
  if (m > 12) {
    m = 1;
    y += 1;
  }
  return clampValidIso(y, m, retDay, addDaysIso(depIso, 3));
}

function findMentionedPlacesInOrder(rawText: string): Array<{
  entry: PlaceKeywordEntry;
  index: number;
  matchedKeyword: string;
}> {
  const low = rawText.toLowerCase();
  const hits: Array<{ entry: PlaceKeywordEntry; index: number; len: number; matchedKeyword: string }> = [];

  for (const entry of PLACE_KEYWORD_MAP) {
    let bestIdx = -1;
    let bestKw = "";
    for (const kw of entry.keywords) {
      const isAsciiShort = /^[a-z0-9_-]{2,4}$/.test(kw);
      let idx = -1;
      if (isAsciiShort) {
        const re = new RegExp(`(?:^|[^a-z0-9])${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|[^a-z0-9])`, "i");
        const m = re.exec(low);
        if (m) idx = m.index;
      } else {
        idx = low.indexOf(kw);
      }
      if (idx >= 0 && (bestIdx === -1 || idx < bestIdx || (idx === bestIdx && kw.length > bestKw.length))) {
        bestIdx = idx;
        bestKw = kw;
      }
    }
    if (bestIdx >= 0) {
      hits.push({ entry, index: bestIdx, len: bestKw.length, matchedKeyword: bestKw });
    }
  }

  // Sort by earliest position, preferring longer matches on ties
  hits.sort((a, b) => a.index - b.index || b.len - a.len);

  // Deduplicate overlapping spans & duplicate airport codes
  const deduped: Array<{ entry: PlaceKeywordEntry; index: number; matchedKeyword: string }> = [];
  const usedRanges: Array<[number, number]> = [];
  const seenCodes = new Set<string>();

  for (const h of hits) {
    const start = h.index;
    const end = h.index + h.len;
    const overlaps = usedRanges.some(([s, e]) => start < e && end > s);
    if (overlaps || seenCodes.has(h.entry.code)) continue;
    usedRanges.push([start, end]);
    seenCodes.add(h.entry.code);
    deduped.push({ entry: h.entry, index: h.index, matchedKeyword: h.matchedKeyword });
  }

  return deduped;
}

export function formatPlaceLabelWithCode(label: string, code: string): string {
  const cleanLabel = (label || "").trim();
  const cleanCode = (code || "").trim().toUpperCase();
  if (!cleanCode) return cleanLabel;
  if (!cleanLabel) return cleanCode;
  const upperLabel = cleanLabel.toUpperCase();
  if (upperLabel.includes(`(${cleanCode})`)) {
    return cleanLabel;
  }
  if (cleanCode === "BKK,DMK" && upperLabel.includes("(BKK/DMK)")) {
    return cleanLabel;
  }
  return `${cleanLabel} (${cleanCode})`;
}

export function buildParsedNotesSummary(parsed: {
  origin: string;
  originLabelTh?: string;
  dest: string;
  destLabelTh?: string;
  depDate: string;
  retDate: string | null;
  tripType: TripType;
  adults: number;
  plusDays: SmartPlusDays;
}): string {
  const origLbl = parsed.originLabelTh || resolvePlaceLabelTh(parsed.origin);
  const destLbl = parsed.destLabelTh || resolvePlaceLabelTh(parsed.dest);
  const depTh = formatThaiShortDateCe(parsed.depDate, "th");
  const retTh = parsed.retDate ? formatThaiShortDateCe(parsed.retDate, "th") : null;
  const arrow = parsed.tripType === "Round-trip" ? "⇄" : "➔";
  const tripLabel = parsed.tripType === "Round-trip" ? "ไป-กลับ" : "ขาไปขาเดียว";
  const datePart =
    parsed.tripType === "Round-trip" && retTh
      ? `${depTh} - ${retTh}`
      : depTh;
  const flexLabel = parsed.plusDays === 0 ? "วันเป๊ะๆ" : `+${parsed.plusDays} วัน`;

  return `${formatPlaceLabelWithCode(origLbl, parsed.origin)} ${arrow} ${formatPlaceLabelWithCode(destLbl, parsed.dest)} • ${tripLabel} • ${datePart} (${flexLabel}) • ${parsed.adults} ท่าน`;
}

/**
 * Smart deterministic Thai/English parser for Facebook Group flight inquiries.
 * - Supports origin from ANY Thai province or foreign city/country
 * - Accurately distinguishes One-way vs Round-trip
 * - Defaults to Exact Date (plusDays = 0)
 */
export function parseGroupFlightQuestionDeterministic(
  rawQuestion: string,
  defaultPlusDays: SmartPlusDays = 0
): ParsedGroupQuestion {
  const clean = (rawQuestion || "").trim();
  const low = clean.toLowerCase();
  const todayIso = getBangkokTodayIso();
  const defaultDep = addDaysIso(todayIso, 21);

  // 1. Detect Origin & Destination from ANY Thai province or international city
  let origin = "BKK,DMK";
  let originLabelTh = "กรุงเทพฯ";
  let dest = "HKG";
  let destLabelTh = "ฮ่องกง";

  // Check explicit IATA pair first e.g. "CNX-SIN", "NRT -> BKK", "HKT to HKG"
  const iataPair = /\b([A-Z]{3})\s*(?:->|➔|⇄|-|–|ไป|มา|ถึง|กลับ|to)\s*([A-Z]{3})\b/i.exec(clean);
  const mentionedPlaces = findMentionedPlacesInOrder(clean);

  if (iataPair) {
    origin = iataPair[1].toUpperCase();
    dest = iataPair[2].toUpperCase();
    originLabelTh = resolvePlaceLabelTh(origin);
    destLabelTh = resolvePlaceLabelTh(dest);
  } else if (mentionedPlaces.length >= 2) {
    // First mentioned place is Origin, second is Destination (e.g. "จากภูเก็ตไปฮ่องกง", "โตเกียวมากรุงเทพ", "เชียงใหม่ไปโซล")
    const first = mentionedPlaces[0];
    const second = mentionedPlaces[1];

    // Check if sentence says "ไป <B> จาก <A>" (reversed order)
    const beforeFirst = low.slice(Math.max(0, first.index - 10), first.index);
    const beforeSecond = low.slice(Math.max(0, second.index - 10), second.index);
    const secondIsOrigin = /(?:จาก|ออกจาก|ขึ้นที่|ต้นทาง)\s*$/.test(beforeSecond) && !/(?:จาก|ออกจาก|ขึ้นที่|ต้นทาง)\s*$/.test(beforeFirst);

    if (secondIsOrigin) {
      origin = second.entry.code;
      originLabelTh = second.entry.labelTh;
      dest = first.entry.code;
      destLabelTh = first.entry.labelTh;
    } else {
      origin = first.entry.code;
      originLabelTh = first.entry.labelTh;
      dest = second.entry.code;
      destLabelTh = second.entry.labelTh;
    }
  } else if (mentionedPlaces.length === 1) {
    const only = mentionedPlaces[0];
    const beforeOnly = low.slice(Math.max(0, only.index - 16), only.index);
    const isOriginOnly =
      /(?:จาก|กลับจาก|ออกจาก|บินจาก|ต้นทาง)\s*$/.test(beforeOnly) ||
      (low.includes("ขากลับ") && !only.entry.isThailand);

    if (isOriginOnly) {
      origin = only.entry.code;
      originLabelTh = only.entry.labelTh;
      dest = "BKK,DMK";
      destLabelTh = "กรุงเทพฯ";
    } else {
      origin = "BKK,DMK";
      originLabelTh = "กรุงเทพฯ";
      dest = only.entry.code;
      destLabelTh = only.entry.labelTh;
    }
  }

  // 2. Detect Passenger Count ("2 ใบ", "3 คน", "4 ท่าน", "2 pax", "2 ที่นั่ง")
  let adults = 1;
  const paxMatch = /(\d+)\s*(?:ใบ|คน|ท่าน|ที่นั่ง|pax|adults?)/i.exec(clean);
  if (paxMatch) {
    const parsedPax = Number(paxMatch[1]);
    if (parsedPax >= 1 && parsedPax <= 9) {
      adults = parsedPax;
    }
  }

  // 3. Detect explicit One-way vs Round-trip cues
  const hasExplicitOneWay =
    /(เที่ยวเดียว|ขาเดียว|ขาไปอย่างเดียว|ขาไปขาเดียว|ขากลับอย่างเดียว|ขากลับขาเดียว|one\s*-?\s*way|\bow\b)/i.test(
      low
    );
  const hasExplicitRoundTrip =
    /(ไป\s*-?\s*กลับ|round\s*-?\s*trip|\brt\b)/i.test(low);
  const hasReturnLineCue =
    /(?:^|\n|\s)(?:ขากลับ|วันกลับ|กลับ\s*(?:>|:|วันที่)|return\s*(?:>|:|date)|inbound)\b/i.test(low);

  // 4. Detect Dates & Infer Trip Type accurately
  let depDate = defaultDep;
  let altDepDate: string | null = null;
  let retDate: string | null = null;
  let hasDateRange = false;
  let hasDetectedDepDate = false;
  let hasDetectedRetDate = false;
  let suggestedPlusDays: SmartPlusDays | undefined = undefined;

  // Pattern A: D1/M - D2/M(/Y) (e.g., "28/1 - 2/2/27")
  const crossMonthSlashRe =
    /(\d{1,2})\s*\/\s*(\d{1,2})\s*(?:-|–|ถึง|to)\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{2,4}))?/i;
  // Pattern B: D1-D2/M(/Y) (e.g., "8-10/1/27", "8-10/01/2027")
  const slashRangeRe = /(\d{1,2})\s*(?:-|–|ถึง|to)\s*(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{2,4}))?/i;

  const crossMatch = crossMonthSlashRe.exec(clean);
  const rangeMatch = !crossMatch ? slashRangeRe.exec(clean) : null;

  if (crossMatch) {
    const d1 = Number(crossMatch[1]);
    const m1 = Number(crossMatch[2]);
    const d2 = Number(crossMatch[3]);
    const m2 = Number(crossMatch[4]);
    depDate = resolveUpcomingMonthDayDate(d1, m1, crossMatch[5], todayIso, defaultDep);
    retDate = resolveReturnMonthDayAfterDep(d2, m2, crossMatch[5], depDate, todayIso);
    hasDateRange = true;
    hasDetectedDepDate = true;
    hasDetectedRetDate = true;
  } else if (rangeMatch) {
    const d1 = Number(rangeMatch[1]);
    const d2 = Number(rangeMatch[2]);
    const m = Number(rangeMatch[3]);
    depDate = resolveUpcomingMonthDayDate(d1, m, rangeMatch[4], todayIso, defaultDep);
    const m2 = d2 < d1 ? (m === 12 ? 1 : m + 1) : m;
    const yr1 = Number(depDate.slice(0, 4));
    const yr2 = d2 < d1 && m === 12 ? yr1 + 1 : yr1;
    retDate = rangeMatch[4]
      ? clampValidIso(d2 < d1 && m === 12 ? yr1 + 1 : yr1, m2, d2, addDaysIso(depDate, 2))
      : clampValidIso(yr2, m2, d2, addDaysIso(depDate, 2));
    hasDateRange = true;
    hasDetectedDepDate = true;
    hasDetectedRetDate = true;
  } else {
    // Pattern D: Thai/EN month names AND multi-line slash dates (supports mixed/multi-line e.g. "ไป > วันที่ 10/12\nกลับ > วันที่ 13/1")
    const MONTH_TOKEN =
      "(?:มกราคม|มกรา|ม\\.?ค\\.?|กุมภาพันธ์|กุมภา|ก\\.?พ\\.?|มีนาคม|มีนา|มี\\.?ค\\.?|เมษายน|เมษา|เม\\.?ย\\.?|พฤษภาคม|พฤษภา|พ\\.?ค\\.?|มิถุนายน|มิถุนา|มิ\\.?ย\\.?|กรกฎาคม|กรกฎา|ก\\.?ค\\.?|สิงหาคม|สิงหา|ส\\.?ค\\.?|กันยายน|กันยา|ก\\.?ย\\.?|ตุลาคม|ตุลา|ต\\.?ค\\.?|พฤศจิกายน|พฤศจิกา|พ\\.?ย\\.?|ธันวาคม|ธันวา|ธ\\.?ค\\.?|january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|october|oct|november|nov|december|dec)";
    const thRangeRe = new RegExp(
      `(\\d{1,2})\\s*(?:-|–|ถึง|to)\\s*(\\d{1,2})\\s*(${MONTH_TOKEN})(?:\\s*(\\d{2,4}))?`,
      "i"
    );
    const thAllSinglesRe = new RegExp(
      `(\\d{1,2})\\s*(${MONTH_TOKEN})(?:\\s*(\\d{2,4}))?`,
      "gi"
    );
    const slashAllRe = /(?:^|[^\d/])(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{2,4}))?(?=$|[^\d/])/g;

    const trm = thRangeRe.exec(clean);
    const allMonthDates = Array.from(clean.matchAll(thAllSinglesRe)).map((m) => ({
      day: Number(m[1]),
      month: resolveMonthToken(m[2]) || 1,
      yearRaw: m[3],
      index: m.index ?? 0,
      role: classifyClauseRole(clean, m.index ?? 0),
    }));
    const allSlashDates = Array.from(clean.matchAll(slashAllRe))
      .map((m) => {
        const leadingOffset = m[0].length - m[0].replace(/^[^\d]+/, "").length;
        const idx = (m.index ?? 0) + leadingOffset;
        return {
          day: Number(m[1]),
          month: Number(m[2]),
          yearRaw: m[3],
          index: idx,
          role: classifyClauseRole(clean, idx),
        };
      })
      .filter((x) => x.day >= 1 && x.day <= 31 && x.month >= 1 && x.month <= 12);

    if (trm) {
      const d1 = Number(trm[1]);
      const d2 = Number(trm[2]);
      const m = resolveMonthToken(trm[3]) || 1;
      depDate = resolveUpcomingMonthDayDate(d1, m, trm[4], todayIso, defaultDep);
      const m2 = d2 < d1 ? (m === 12 ? 1 : m + 1) : m;
      retDate = resolveReturnMonthDayAfterDep(d2, m2, trm[4], depDate, todayIso);
      hasDateRange = true;
      hasDetectedDepDate = true;
      hasDetectedRetDate = true;
    } else if (allMonthDates.length + allSlashDates.length >= 2) {
      const combined = [...allMonthDates, ...allSlashDates].sort((a, b) => a.index - b.index);
      const depPick = combined.find((x) => x.role === "dep") || combined[0];
      const retPick =
        combined.find((x) => x !== depPick && x.role === "ret") ||
        combined.find((x) => x !== depPick);

      depDate = resolveUpcomingMonthDayDate(
        depPick.day,
        depPick.month,
        depPick.yearRaw,
        todayIso,
        defaultDep
      );
      hasDetectedDepDate = true;

      if (retPick) {
        retDate = resolveReturnMonthDayAfterDep(
          retPick.day,
          retPick.month,
          retPick.yearRaw,
          depDate,
          todayIso
        );
        hasDateRange = true;
        hasDetectedRetDate = true;
      }
    } else if (allMonthDates.length === 1 || allSlashDates.length === 1) {
      const single = allMonthDates[0] || allSlashDates[0];
      depDate = resolveUpcomingMonthDayDate(
        single.day,
        single.month,
        single.yearRaw,
        todayIso,
        defaultDep
      );
      hasDetectedDepDate = true;
      retDate = null;

      // Check if there is a monthless return day after it (e.g. "30 ธ.ค. กลับวันที่ 3" or "ไป 10/12 กลับวันที่ 15")
      const explicitRetRe = /(?:ขากลับ|กลับวันที่|กลับ\s*(?:>|:)?)\s*(?:วันที่\s*)?(\d{1,2})(?!\s*\/\s*\d)/i;
      const retMatch = explicitRetRe.exec(clean);
      if (retMatch) {
        const rDay = Number(retMatch[1]);
        if (rDay >= 1 && rDay <= 31) {
          retDate = resolveReturnDayAfterDep(rDay, depDate);
          hasDateRange = true;
          hasDetectedRetDate = true;
        }
      }
    } else {
      const isPostSongkran = /(?:หลังสงกรานต์|post[- ]?songkran)/i.test(low);
      if (isPostSongkran) {
        depDate = resolveUpcomingMonthDayDate(16, 4, undefined, todayIso, defaultDep);
        retDate =
          hasExplicitRoundTrip || hasReturnLineCue
            ? resolveReturnMonthDayAfterDep(20, 4, undefined, depDate, todayIso)
            : null;
        if (retDate) {
          hasDateRange = true;
          hasDetectedRetDate = true;
        }
        hasDetectedDepDate = true;
        suggestedPlusDays = 3;
      } else {
        let matchedThaiMonth: number | null = null;
        for (const tm of THAI_MONTH_MAP) {
          if (tm.patterns.some((p) => low.includes(p))) {
            matchedThaiMonth = tm.month;
            break;
          }
        }
        if (matchedThaiMonth !== null) {
          depDate = resolveUpcomingMonthDayDate(10, matchedThaiMonth, undefined, todayIso, defaultDep);
          retDate = null;
        } else {
        // Pattern E: Monthless Thai dates (e.g. "30หรือ31ก็ได้ค่ะ ขากลับวันที่3", "ไปวันที่ 25 กลับวันที่ 2", "ขาไป 10 ขากลับ 14")
        let foundDepFromMonthless = false;

        // 1) Flexible OR departure day: "30หรือ31ก็ได้", "30 หรือ 31"
        const flexOrRe = /(\d{1,2})\s*(?:หรือ|or)\s*(\d{1,2})(?!\s*(?:ใบ|คน|ท่าน|ที่นั่ง|บาท|kg|กก))/i;
        const flexOrMatch = flexOrRe.exec(clean);
        if (flexOrMatch) {
          const d1 = Number(flexOrMatch[1]);
          const d2 = Number(flexOrMatch[2]);
          if (d1 >= 1 && d1 <= 31 && d2 >= 1 && d2 <= 31) {
            depDate = resolveUpcomingDayOfMonth(d1, todayIso, defaultDep);
            altDepDate = resolveReturnDayAfterDep(d2, depDate);
            const diff = Math.abs(d2 - d1);
            if (diff >= 1 && diff <= 3) {
              suggestedPlusDays = diff as SmartPlusDays;
            }
            foundDepFromMonthless = true;
            hasDetectedDepDate = true;
          }
        }

        // 2) Explicit return day: "ขากลับวันที่3", "กลับวันที่ 3", "กลับ > วันที่ 3", "ขากลับ 3"
        const explicitRetRe = /(?:ขากลับ|วันกลับ|กลับ)\s*(?:>|:)?\s*(?:วันที่\s*)?(\d{1,2})(?!\d)/i;
        const explicitRetMatch = explicitRetRe.exec(clean);

        // 3) If dep wasn't matched by flexOr, check explicit departure day or plain day range
        if (!foundDepFromMonthless) {
          const monthlessRangeRe = /(\d{1,2})\s*(?:-|–|ถึง)\s*(\d{1,2})(?!\s*(?:ใบ|คน|ท่าน|ที่นั่ง|วัน|คืน|บาท|kg|กก|\/))/;
          const explicitDepRe = /(?:ขาไป|ไป|ออกเดินทาง|วันไป|เดินทาง|บิน)\s*(?:>|:)?\s*(?:วันที่\s*)?(\d{1,2})(?!\d)/i;
          const mrMatch = monthlessRangeRe.exec(clean);
          const edMatch = explicitDepRe.exec(clean);

          if (mrMatch) {
            const d1 = Number(mrMatch[1]);
            const d2 = Number(mrMatch[2]);
            if (d1 >= 1 && d1 <= 31 && d2 >= 1 && d2 <= 31) {
              depDate = resolveUpcomingDayOfMonth(d1, todayIso, defaultDep);
              retDate = resolveReturnDayAfterDep(d2, depDate);
              hasDateRange = true;
              hasDetectedDepDate = true;
              hasDetectedRetDate = true;
              foundDepFromMonthless = true;
            }
          } else if (edMatch) {
            const d1 = Number(edMatch[1]);
            if (d1 >= 1 && d1 <= 31) {
              depDate = resolveUpcomingDayOfMonth(d1, todayIso, defaultDep);
              hasDetectedDepDate = true;
              foundDepFromMonthless = true;
            }
          }
        }

        if (explicitRetMatch) {
          const rDay = Number(explicitRetMatch[1]);
          if (rDay >= 1 && rDay <= 31) {
            retDate = resolveReturnDayAfterDep(rDay, depDate);
            hasDateRange = true;
            hasDetectedRetDate = true;
          }
        }
      }
      }
    }
  }

  // Decide TripType cleanly:
  // - Explicit One-way always wins
  // - Date range (e.g. 8-10/1/27 or multi-line ไป/กลับ dates) -> Round-trip
  // - Explicit Round-trip or return cue -> Round-trip (with default +3 days if retDate missing)
  // - Single date with no Round-trip mention -> One-way!
  let tripType: TripType;
  if (hasExplicitOneWay) {
    tripType = "One-way";
    retDate = null;
  } else if (hasDateRange || hasExplicitRoundTrip || (hasReturnLineCue && hasDetectedRetDate)) {
    tripType = "Round-trip";
    if (!retDate) retDate = addDaysIso(depDate, 3);
  } else if (hasExplicitRoundTrip || hasReturnLineCue) {
    tripType = "Round-trip";
    retDate = addDaysIso(depDate, 3);
  } else {
    tripType = "One-way";
    retDate = null;
  }

  // Ensure depDate is not in the past while preserving chronological year rollover for retDate
  if (depDate < todayIso) {
    const [, m, d] = depDate.split("-").map(Number);
    const nextYr = Number(todayIso.slice(0, 4)) + 1;
    const oldDepYr = Number(depDate.slice(0, 4));
    const yrShift = Math.max(1, nextYr - oldDepYr);
    depDate = clampValidIso(nextYr, m, d, defaultDep);
    if (retDate) {
      const [oldRetY, rm, rd] = retDate.split("-").map(Number);
      retDate = clampValidIso(oldRetY + yrShift, rm, rd, addDaysIso(depDate, 2));
    }
  }

  if (tripType === "Round-trip" && retDate && retDate < depDate) {
    const [, rm, rd] = retDate.split("-").map(Number);
    const rolled = clampValidIso(Number(depDate.slice(0, 4)) + 1, rm, rd, addDaysIso(depDate, 2));
    retDate = rolled >= depDate ? rolled : addDaysIso(depDate, 2);
  }

  const hasDetectedRoute = Boolean(iataPair || mentionedPlaces.length >= 1);
  const hasFuzzyThaiDates =
    /(หลังสงกรานต์|สงกรานต์|พรุ่งนี้|มะรืน|สัปดาห์หน้า|อาทิตย์หน้า|เดือนหน้า|ต้นเดือน|กลางเดือน|ปลายเดือน|อีก\s*\d+\s*วัน|อยู่\s*\d+\s*(?:วัน|คืน)|ช่วงสงกรานต์|ช่วงปีใหม่|วันหยุดยาว|ศุกร์หน้า|เสาร์หน้า|อาทิตย์นี้|ศุกร์นี้|เสาร์นี้|จันทร์หน้า|อังคารหน้า|พุธหน้า|พฤหัสหน้า|next\s+(?:week|month|friday|saturday|sunday|monday)|tomorrow)/i.test(
      low
    );
  const needsAiFallback = Boolean(
    !hasDetectedRoute ||
      !hasDetectedDepDate ||
      hasFuzzyThaiDates ||
      ((hasExplicitRoundTrip || hasReturnLineCue) && !hasDetectedRetDate)
  );

  const result: ParsedGroupQuestion = {
    rawQuestion: clean,
    origin,
    originLabelTh,
    dest,
    destLabelTh,
    depDate,
    altDepDate,
    retDate,
    tripType,
    adults,
    children: 0,
    plusDays: defaultPlusDays,
    suggestedPlusDays,
    parsedBy: "smart_thai_parser",
    notes: "",
    hasDetectedRoute,
    hasDetectedDepDate,
    hasDetectedRetDate,
    needsAiFallback,
  };
  result.notes = buildParsedNotesSummary(result);
  return result;
}
