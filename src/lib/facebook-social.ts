import { getThaiCityName } from "@/lib/catalog";
import { saveSearchAndDeals } from "@/lib/deals-store";
import { runConcurrentFlightSearch } from "@/lib/flight-provider";
import {
  buildParsedNotesSummary,
  type ParsedGroupQuestion,
  parseGroupFlightQuestionDeterministic,
  resolvePlaceLabelTh,
} from "@/lib/group-question-parser";
import { formatThaiShortDateCe } from "@/lib/i18n";
import { SEO_ROUTE_GUIDES } from "@/lib/seo-routes";
import { getServerCatalogBundle } from "@/lib/server-catalog";
import type { FlightResultItem, SmartPlusDays, TripType } from "@/lib/types";
import { buildDealOgImageUrl } from "@/lib/urls";
import { addDaysIso, getBangkokTodayIso, isValidIsoDate, validateSearchRows } from "@/lib/validation";

export type { ParsedGroupQuestion };
export { parseGroupFlightQuestionDeterministic };

export type FacebookContentPillar =
  | "daily_deal"
  | "split_hack"
  | "airport_compare"
  | "long_haul_deal"
  | "weekend_escape"
  | "travel_news"
  | "group_reply";

export type SocialPostType = "daily_deal" | "blog_article";

export type SocialQueueStatus =
  | "draft"
  | "pending_review"
  | "approved"
  | "published"
  | "failed";

export interface SocialPostQueueItem {
  id: string;
  pillar: FacebookContentPillar;
  post_type?: SocialPostType;
  status: SocialQueueStatus;
  title: string;
  origin: string;
  dest: string;
  dep_date: string | null;
  ret_date: string | null;
  scheduled_for?: string | null;
  lowest_price_thb: number | null;
  airline_summary: string;
  share_code: string;
  blog_post_id?: string | null;
  image_url: string;
  caption_text: string;
  first_comment_text: string;
  fb_page_id: string;
  fb_post_id: string;
  fb_comment_id: string;
  error_message: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface GroupCopilotDealCard {
  shareCode: string;
  origin: string;
  destIata: string;
  origCityTh: string;
  destCityTh: string;
  depDate: string;
  retDate: string | null;
  depDateTh: string;
  retDateTh: string | null;
  tripType: TripType;
  airline: string;
  outboundAirline: string;
  returnAirline: string;
  outboundPriceThb: number;
  returnPriceThb: number;
  stopsLabel: string;
  timesSummary: string;
  pricePerAdultThb: number;
  totalPaxPriceThb: number;
  dayOffset: number;
  isExactRequestedDate: boolean;
  savingsVsExactDateThb: number;
  separateTotalThb: number;
  bundledPriceThb: number;
  ogSvgUrl: string;
  ogPngUrl: string;
  shareDealUrl: string;
}

export interface GroupCopilotReplyOption {
  id: "concise" | "radar_compare" | "with_link";
  label: string;
  description: string;
  replyText: string;
  recommendedCard: GroupCopilotDealCard;
}

export interface GroupCopilotResponse {
  parsed: ParsedGroupQuestion;
  provider: "travelpayouts" | "demo";
  bestOverallDeal: GroupCopilotDealCard;
  exactDateDeal: GroupCopilotDealCard | null;
  bestOneWayOutDeal: GroupCopilotDealCard | null;
  topAlternatives: GroupCopilotDealCard[];
  replyOptions: GroupCopilotReplyOption[];
}

export interface FacebookPublishResult {
  published: boolean;
  mode: "graph_api" | "dry_run_unconfigured" | "error";
  pageId?: string;
  postId?: string;
  commentId?: string;
  permalinkUrl?: string;
  error?: string;
}

const g = globalThis as unknown as {
  __taSocialQueue?: SocialPostQueueItem[];
};
const localSocialQueue = (g.__taSocialQueue ??= []);

export function isFacebookGraphConfigured(): boolean {
  const pageId = (process.env.FB_PAGE_ID || "").trim();
  const token = (process.env.FB_PAGE_ACCESS_TOKEN || "").trim();
  return Boolean(pageId && token);
}

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ""
  ).trim();
  return { url, key, configured: Boolean(url && key) };
}

function sbHeaders(apiKey: string, json = false): Record<string, string> {
  const headers: Record<string, string> = { apikey: apiKey };
  if (apiKey.startsWith("eyJ") && apiKey.split(".").length === 3) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  if (json) headers["Content-Type"] = "application/json";
  return headers;
}

/**
 * Hybrid group flight question parser (Multi-line Regex + Gemini AI Fallback).
 * Returns detailed extraction metadata & never throws when GEMINI_API_KEY is missing.
 */
export async function parseGroupFlightQuestionDetailed(
  rawQuestion: string,
  defaultPlusDays: SmartPlusDays = 0
): Promise<{
  parsed: ParsedGroupQuestion;
  usedAi: boolean;
  aiError?: string;
}> {
  const base = parseGroupFlightQuestionDeterministic(rawQuestion, defaultPlusDays);
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return {
      parsed: base,
      usedAi: false,
      aiError: "GEMINI_API_KEY ยังไม่ได้ตั้งค่า ใช้ผลการแกะโจทย์แบบ Local Parser",
    };
  }

  const todayIso = getBangkokTodayIso();
  const todayWeekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    weekday: "long",
  }).format(new Date());

  const prompt = `คุณคือระบบ AI แกะโจทย์คำถามหาตั๋วเครื่องบินจากกลุ่ม Facebook (ภาษาไทย/อังกฤษ รองรับหลายบรรทัดและภาษาพูด)
วันปัจจุบัน (Asia/Bangkok UTC+7): ${todayIso} (${todayWeekday})
ข้อความจากผู้ใช้:
"""
${rawQuestion}
"""
ค่าเบื้องต้นที่ Local Regex แกะได้: ${JSON.stringify({
    origin: base.origin,
    dest: base.dest,
    depDate: base.depDate,
    retDate: base.retDate,
    tripType: base.tripType,
    adults: base.adults,
  })}

กฎสำคัญ:
1. ต้นทาง (origin) อาจเป็นจังหวัดอื่นในไทย (เช่น เชียงใหม่=CNX, ภูเก็ต=HKT, หาดใหญ่=HDY, ขอนแก่น=KKC, อุบล=UBP) หรือต่างประเทศ (เช่น โตเกียว=METRO_TYO, โซล=ICN, ลอนดอน=LHR, ฮานอย=HAN) ถ้าไม่ระบุต้นทางให้ใช้ "BKK,DMK"
2. แยกแยะ tripType และคำบอกทิศทางหลายบรรทัดให้แม่นยำ:
   - ถ้ามีทั้งขาไปและขากลับ (เช่น "ไป > วันที่ 10/12" + "กลับ > วันที่ 13/1", "อยู่ 5 วัน", "กลับอาทิตย์หน้า", "ไป-กลับ") -> tripType = "Round-trip" และต้องระบุทั้ง depDate และ retDate
   - ถ้ามีแค่วันเดียว หรือระบุ "เที่ยวเดียว/ขาเดียว/ขาไปอย่างเดียว/ขากลับอย่างเดียว" -> tripType = "One-way" และ retDate = null
3. คำนวณวันที่สัมพันธ์จากวันนี้ (${todayIso} / ${todayWeekday}) เช่น "ศุกร์หน้า", "อาทิตย์หน้า", "ต้นเดือนหน้า", "อยู่ 5 วัน" (retDate = depDate + 5 วัน)
4. การทบปีอัตโนมัติ:
   - ถ้าไม่ระบุปี ให้เลือกวันที่ใกล้ที่สุดในอนาคต (>= ${todayIso})
   - ถ้าวันกลับ (retDate) ไม่มีปีและอยู่ก่อนวันไป (เช่น ไป 10/12 กลับ 13/1) ให้ทบปีวันกลับข้ามไปปีถัดไป (เช่น 2026-12-10 และ 2027-01-13)
   - ถ้าปีเป็น 2 หลัก: 26=2026, 27=2027; พ.ศ. เช่น 69=2026, 70=2027, 2569=2026, 2570=2027

ตอบกลับเป็น JSON Object เท่านั้น (ห้ามใส่ markdown หรือคำอธิบายเพิ่มเติม):
{
  "origin": "IATA หรือ Macro เช่น BKK,DMK, CNX, HKT, METRO_TYO",
  "originLabelTh": "ชื่อเมืองต้นทางภาษาไทย",
  "dest": "IATA 3 ตัวอักษร หรือ BKK,DMK, METRO_TYO, METRO_OSA",
  "destLabelTh": "ชื่อเมืองปลายทางภาษาไทย",
  "depDate": "YYYY-MM-DD",
  "retDate": "YYYY-MM-DD หรือ null",
  "tripType": "Round-trip หรือ One-way",
  "adults": 1
}`;

  const primaryModel = (process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash-lite").trim();
  const modelsToTry = Array.from(new Set([primaryModel, "gemini-2.5-flash"].filter(Boolean)));
  let lastErr = "AI response unavailable";

  for (const model of modelsToTry) {
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: "application/json",
            },
          }),
          signal: AbortSignal.timeout(6500),
        }
      );
      if (!resp.ok) {
        lastErr = `Gemini HTTP ${resp.status}`;
        continue;
      }
      const data = (await resp.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawTxt = (data.candidates?.[0]?.content?.parts?.[0]?.text || "")
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      if (!rawTxt) {
        lastErr = "Empty AI output";
        continue;
      }

      const parsed = JSON.parse(rawTxt) as Partial<ParsedGroupQuestion> & {
        destination?: string;
        outboundDate?: string;
        returnDate?: string | null;
        passengers?: number;
      };

      const rawDep = parsed.depDate || parsed.outboundDate || "";
      const dep =
        rawDep && isValidIsoDate(rawDep) && rawDep >= todayIso ? rawDep : base.depDate;
      const tripType: TripType =
        parsed.tripType === "One-way" || parsed.tripType === "Round-trip"
          ? parsed.tripType
          : base.tripType;
      const rawRet =
        parsed.retDate !== undefined ? parsed.retDate : parsed.returnDate;
      const ret =
        tripType === "One-way"
          ? null
          : rawRet && isValidIsoDate(rawRet) && rawRet >= dep
            ? rawRet
            : base.retDate || addDaysIso(dep, 3);

      const finalOrigin = String(parsed.origin || base.origin).trim().toUpperCase();
      const finalDest = String(parsed.dest || parsed.destination || base.dest)
        .trim()
        .toUpperCase();
      const finalAdults = Math.max(
        1,
        Math.min(9, Number(parsed.adults || parsed.passengers || base.adults) || 1)
      );

      const merged: ParsedGroupQuestion = {
        ...base,
        origin: finalOrigin,
        originLabelTh: parsed.originLabelTh || resolvePlaceLabelTh(finalOrigin),
        dest: finalDest,
        destLabelTh: parsed.destLabelTh || resolvePlaceLabelTh(finalDest),
        depDate: dep,
        retDate: ret,
        tripType,
        adults: finalAdults,
        parsedBy: "gemini",
        hasDetectedRoute: true,
        hasDetectedDepDate: true,
        hasDetectedRetDate: tripType === "Round-trip" ? Boolean(ret) : false,
        needsAiFallback: false,
        notes: "",
      };
      merged.notes = buildParsedNotesSummary(merged);
      return { parsed: merged, usedAi: true };
    } catch (err) {
      lastErr = err instanceof Error ? err.message : "AI parse failed";
    }
  }

  return { parsed: base, usedAi: false, aiError: lastErr };
}

/**
 * Optional Gemini refinement on top of deterministic parser when GEMINI_API_KEY is configured.
 */
export async function parseGroupFlightQuestion(
  rawQuestion: string,
  defaultPlusDays: SmartPlusDays = 0
): Promise<ParsedGroupQuestion> {
  const { parsed } = await parseGroupFlightQuestionDetailed(rawQuestion, defaultPlusDays);
  return parsed;
}

function itemToCopilotDealCard(
  item: FlightResultItem,
  adults: number,
  exactDatePrice: number | null,
  siteBaseUrl: string
): GroupCopilotDealCard {
  const { airports } = getServerCatalogBundle();
  const pricePerAdult = Number(item.reference_price || item.outbound_price || 0);
  const origCityTh = getThaiCityName(item.origin, airports, item.origin);
  const destCityTh = getThaiCityName(item.dest_iata, airports, item.city_name);
  const depDateTh = formatThaiShortDateCe(item.dep_date, "th");
  const retDateTh = item.ret_date ? formatThaiShortDateCe(item.ret_date, "th") : null;

  // Build 1:1 square Facebook card URLs (keeps default 1200x630 og:image for website link previews)
  const rawOgPath = buildDealOgImageUrl({ item, adults, children: 0 });
  const [pathPart, qsPart] = rawOgPath.split("?");
  const svgPath = pathPart.replace(/\.(png|svg)$/i, "");
  const pngPath = `${svgPath}.png`;
  const fbQs = qsPart ? `${qsPart}&ratio=1:1` : "ratio=1:1";
  const ogSvgUrl = `${svgPath}?${fbQs}`;
  const ogPngUrl = `${pngPath}?${fbQs}`;
  const cleanSite = (siteBaseUrl || "https://faretarget.com").replace(/\/+$/, "");

  const isExact = item.day_offset === 0;
  const savings =
    !isExact && exactDatePrice && exactDatePrice > pricePerAdult
      ? exactDatePrice - pricePerAdult
      : 0;

  const isRoundTrip = item.trip_type === "Round-trip";
  const outboundAirline = item.outbound_airline || item.airline_summary || "สายการบินราคาพิเศษ";
  const returnAirline =
    item.return_airline && item.return_airline !== "-" ? item.return_airline : outboundAirline;
  const outboundPriceThb = Number(
    item.outbound_price || (isRoundTrip ? Math.round(pricePerAdult * 0.53) : pricePerAdult)
  );
  const returnPriceThb = Number(
    item.return_price || (isRoundTrip ? Math.round(pricePerAdult * 0.56) : 0)
  );

  return {
    shareCode: item.share_code || "preview",
    origin: item.origin,
    destIata: item.dest_iata,
    origCityTh,
    destCityTh,
    depDate: item.dep_date,
    retDate: item.ret_date,
    depDateTh,
    retDateTh,
    tripType: item.trip_type,
    airline: outboundAirline,
    outboundAirline,
    returnAirline,
    outboundPriceThb,
    returnPriceThb,
    stopsLabel: item.stops_label || "Direct",
    timesSummary: item.outbound_times || item.times_summary || "",
    pricePerAdultThb: pricePerAdult,
    totalPaxPriceThb: pricePerAdult * adults,
    dayOffset: item.day_offset,
    isExactRequestedDate: isExact,
    savingsVsExactDateThb: savings,
    separateTotalThb: Number(item.separate_total || pricePerAdult),
    bundledPriceThb: Number(item.bundled_price || pricePerAdult),
    ogSvgUrl,
    ogPngUrl,
    shareDealUrl: `${cleanSite}/d/${item.share_code || "preview"}`,
  };
}

/**
 * Runs the Facebook Group Question Copilot:
 * 1. Parses the natural Thai/English Facebook Group question (any origin/dest, One-way vs Round-trip)
 * 2. Defaults to Exact Date (plusDays = 0) unless +1/+2/+3 is chosen
 * 3. Generates crisp SVG & PNG Deal Cards + 3 ready-to-paste replies
 */
export async function runFacebookGroupCopilot(params: {
  rawQuestion: string;
  overrideOrigin?: string;
  overrideDest?: string;
  overrideDepDate?: string;
  overrideRetDate?: string | null;
  overrideTripType?: TripType;
  overrideAdults?: number;
  overridePlusDays?: SmartPlusDays;
  siteBaseUrl?: string;
}): Promise<GroupCopilotResponse> {
  const startedAt = Date.now();
  const initialPlusDays: SmartPlusDays =
    params.overridePlusDays !== undefined && [0, 1, 2, 3].includes(Number(params.overridePlusDays))
      ? (Number(params.overridePlusDays) as SmartPlusDays)
      : 0;
  const parsed = await parseGroupFlightQuestion(params.rawQuestion, initialPlusDays);

  if (params.overrideOrigin) {
    parsed.origin = params.overrideOrigin.trim().toUpperCase();
    parsed.originLabelTh = resolvePlaceLabelTh(parsed.origin);
  }
  if (params.overrideDest) {
    parsed.dest = params.overrideDest.trim().toUpperCase();
    parsed.destLabelTh = resolvePlaceLabelTh(parsed.dest);
  }
  if (params.overrideDepDate && isValidIsoDate(params.overrideDepDate)) {
    parsed.depDate = params.overrideDepDate;
  }
  if (params.overrideTripType) {
    parsed.tripType = params.overrideTripType;
  }
  if (params.overrideRetDate !== undefined) {
    parsed.retDate =
      parsed.tripType === "One-way"
        ? null
        : params.overrideRetDate && isValidIsoDate(params.overrideRetDate)
          ? params.overrideRetDate
          : parsed.retDate;
  }
  if (parsed.tripType === "One-way") {
    parsed.retDate = null;
  } else if (!parsed.retDate) {
    parsed.retDate = addDaysIso(parsed.depDate, 3);
  }
  if (params.overrideAdults) {
    parsed.adults = Math.max(1, Math.min(9, Number(params.overrideAdults)));
  }
  parsed.plusDays = initialPlusDays;

  const bundle = getServerCatalogBundle();
  if (bundle.airports[parsed.origin]) {
    parsed.originLabelTh = getThaiCityName(
      parsed.origin,
      bundle.airports,
      bundle.airports[parsed.origin].city
    );
  }
  if (bundle.airports[parsed.dest]) {
    parsed.destLabelTh = getThaiCityName(
      parsed.dest,
      bundle.airports,
      bundle.airports[parsed.dest].city
    );
  }
  parsed.notes = buildParsedNotesSummary(parsed);

  const effectiveRetDate = parsed.retDate || addDaysIso(parsed.depDate, 3);
  const validation = validateSearchRows(
    [
      {
        id: 1,
        origin: parsed.origin,
        dest: parsed.dest,
        depDate: parsed.depDate,
        retDate: effectiveRetDate,
      },
    ],
    parsed.tripType,
    parsed.plusDays,
    bundle.macros,
    bundle.primaryHubs,
    bundle.airports
  );

  const specs = validation.specs.slice(0, 14);
  let { results, provider } = await runConcurrentFlightSearch({
    specs,
    tripType: parsed.tripType,
    stopFilter: "All Flights",
    plusDays: parsed.plusDays,
    adults: parsed.adults,
    children: 0,
    currency: "THB",
    lang: "th",
  });

  // Fallback to FareTarget benchmark simulation if far-future date has no live cached tickets yet
  const hasOkResult = results.some(
    (r) => r.status === "OK" && typeof r.reference_price === "number" && r.reference_price > 0
  );
  if (!hasOkResult && specs.length > 0) {
    const fallbackRun = await runConcurrentFlightSearch({
      specs,
      tripType: parsed.tripType,
      stopFilter: "All Flights",
      plusDays: parsed.plusDays,
      adults: parsed.adults,
      children: 0,
      currency: "THB",
      lang: "th",
      forceDemo: true,
    });
    results = fallbackRun.results;
    provider = fallbackRun.provider;
  }

  const searchId = crypto.randomUUID();
  await saveSearchAndDeals({
    searchId,
    req: {
      rows: [
        {
          id: 1,
          origin: parsed.origin,
          dest: parsed.dest,
          depDate: parsed.depDate,
          retDate: effectiveRetDate,
        },
      ],
      tripType: parsed.tripType,
      stopFilter: "All Flights",
      plusDays: parsed.plusDays,
      adults: parsed.adults,
      children: 0,
      currency: "THB",
      lang: "th",
      triggerSource: "seo_route",
    },
    results,
    durationMs: Date.now() - startedAt,
    meta: {
      provider,
      triggerSource: "fb_group_copilot",
    },
  });

  const priced = results
    .filter((r) => r.status === "OK" && typeof r.reference_price === "number" && r.reference_price > 0)
    .sort((a, b) => (a.reference_price || 999999) - (b.reference_price || 999999));

  const siteBase = params.siteBaseUrl || process.env.NEXT_PUBLIC_SITE_URL || "https://faretarget.com";

  const exactItem = priced.find((r) => r.day_offset === 0) || priced[0];
  const exactPrice = exactItem?.reference_price || null;

  const cards = priced.map((item) =>
    itemToCopilotDealCard(item, parsed.adults, exactPrice, siteBase)
  );

  const bestCard = cards[0];
  const exactCard = cards.find((c) => c.isExactRequestedDate) || bestCard;

  let bestOneWayCard: GroupCopilotDealCard | null = null;
  if (priced.length > 0) {
    const cheapestOutItem = [...priced].sort(
      (a, b) => (a.outbound_price || a.reference_price || 999999) - (b.outbound_price || b.reference_price || 999999)
    )[0];
    const oneWayClone: FlightResultItem = {
      ...cheapestOutItem,
      trip_type: "One-way",
      ret_date: null,
      reference_price: cheapestOutItem.outbound_price || cheapestOutItem.reference_price,
      airline_summary: cheapestOutItem.outbound_airline || cheapestOutItem.airline_summary,
    };
    bestOneWayCard = itemToCopilotDealCard(oneWayClone, 1, null, siteBase);
  }

  const reqDepTh = formatThaiShortDateCe(parsed.depDate, "th");
  const reqRetTh = parsed.retDate ? formatThaiShortDateCe(parsed.retDate, "th") : null;
  const isOneWay = parsed.tripType === "One-way";
  const tripTypeTh = isOneWay ? "เที่ยวเดียว (ขาไปขาเดียว)" : "ไป-กลับ";
  const dateWindowLabel = !isOneWay && reqRetTh ? `${reqDepTh} - ${reqRetTh}` : reqDepTh;
  const flexText = parsed.plusDays === 0 ? "วันเป๊ะๆ" : `+${parsed.plusDays} วัน`;
  const paxNote =
    parsed.adults > 1
      ? ` (สำหรับ ${parsed.adults} ท่าน ตกประมาณ ${bestCard.totalPaxPriceThb.toLocaleString("en-US")} บาท)`
      : "";

  const oneWayTarget = bestOneWayCard || bestCard;
  const primaryCard = isOneWay ? bestCard : oneWayTarget;

  const conciseReply =
    primaryCard.depDate !== parsed.depDate
      ? `ราคาดีที่สุดในช่วงนั้นจะเป็นวันที่ ${primaryCard.depDateTh} ครับ (${primaryCard.airline} ${isOneWay ? "เที่ยวเดียว " : ""}เริ่มต้น ${primaryCard.pricePerAdultThb.toLocaleString("en-US")} บาท/ท่าน)`
      : `ราคาดีที่สุดวันที่ ${primaryCard.depDateTh} ครับ (${primaryCard.airline} ${isOneWay ? "เที่ยวเดียว " : ""}ประมาณ ${primaryCard.pricePerAdultThb.toLocaleString("en-US")} บาท/ท่าน)`;

  const diffNote =
    bestCard.savingsVsExactDateThb > 0 && exactCard && parsed.plusDays > 0
      ? `ถ้าบินตรงวันที่ ${reqDepTh} ราคา${tripTypeTh}จะอยู่ที่ ${exactCard.pricePerAdultThb.toLocaleString("en-US")} บาท/ท่าน แต่ถ้าขยับเป็นวันที่ ${bestCard.depDateTh}${!isOneWay && bestCard.retDateTh ? ` - ${bestCard.retDateTh}` : ""} จะลดเหลือ ${bestCard.pricePerAdultThb.toLocaleString("en-US")} บาท/ท่าน (ประหยัดลง ${bestCard.savingsVsExactDateThb.toLocaleString("en-US")} บาท/ใบ)`
      : `วันที่ ${bestCard.depDateTh}${!isOneWay && bestCard.retDateTh ? ` - ${bestCard.retDateTh}` : ""} ราคา${tripTypeTh}ดีที่สุดอยู่ที่ ${bestCard.pricePerAdultThb.toLocaleString("en-US")} บาท/ท่าน ครับ`;

  const radarReply = [
    `ลองสแกนเทียบราคา${tripTypeTh} ${bestCard.origCityTh} ➔ ${bestCard.destCityTh} ช่วง ${dateWindowLabel} (${flexText}) ให้แล้วครับ ✈️`,
    `• ${diffNote}`,
    `• สายการบิน: ${bestCard.airline} (ขึ้นเครื่องที่ ${bestCard.origCityTh} ${bestCard.origin} ➔ ${bestCard.destCityTh} ${bestCard.destIata})${paxNote}`,
  ].join("\n");

  const withLinkLines = [
    `ลองสแกนเทียบราคา${tripTypeTh} ${bestCard.origCityTh} ➔ ${bestCard.destCityTh} ช่วง ${dateWindowLabel} (${flexText}) ให้แล้วครับ ✈️`,
    `• ${diffNote}`,
  ];
  if (isOneWay) {
    withLinkLines.push(
      `• ขาไป (${bestCard.depDateTh}): ${bestCard.outboundPriceThb.toLocaleString("en-US")} บาท/ท่าน • สายการบิน: ${bestCard.outboundAirline} (${bestCard.origCityTh} ${bestCard.origin} ➔ ${bestCard.destCityTh} ${bestCard.destIata})${paxNote}`
    );
  } else {
    withLinkLines.push(
      `• ขาไป (${bestCard.depDateTh}): ประมาณ ${bestCard.outboundPriceThb.toLocaleString("en-US")} บาท/ท่าน • สายการบิน: ${bestCard.outboundAirline} (${bestCard.origCityTh} ${bestCard.origin} ➔ ${bestCard.destCityTh} ${bestCard.destIata})`,
      `• ขากลับ (${bestCard.retDateTh || "-"}): ประมาณ ${bestCard.returnPriceThb.toLocaleString("en-US")} บาท/ท่าน • สายการบิน: ${bestCard.returnAirline} (${bestCard.destCityTh} ${bestCard.destIata} ➔ ${bestCard.origCityTh} ${bestCard.origin})${paxNote}`
    );
  }
  withLinkLines.push(`• ดูตารางเวลาบินและเทียบราคาสดได้ที่: ${bestCard.shareDealUrl}`);
  const withLinkReply = withLinkLines.join("\n");

  const replyOptions: GroupCopilotReplyOption[] = [
    {
      id: "concise",
      label: "แบบที่ 1: สั้นกระชับเหมือนคนตอบจริง (สไตล์เดียวกับในสกรีนแคป)",
      description: "ข้อความสั้น 1 บรรทัด + แนบรูปการ์ดตั๋ว ไม่ใส่ลิงก์ ปลอดภัยจากบอทแอดมินกลุ่ม 100%",
      replyText: conciseReply,
      recommendedCard: primaryCard,
    },
    {
      id: "radar_compare",
      label: `แบบที่ 2: สรุปราคา${tripTypeTh} (${flexText}) & คำนวณรวมตามจำนวนคน`,
      description: "โชว์รายละเอียดสายการบิน สนามบิน และยอดรวมตามจำนวนคนโดยไม่วางลิงก์",
      replyText: radarReply,
      recommendedCard: bestCard,
    },
    {
      id: "with_link",
      label: "แบบที่ 3: จัดเต็มพร้อมลิงก์กดดูไฟลท์บน FareTarget.com",
      description: "เหมาะสำหรับกลุ่มที่อนุญาตให้แปะลิงก์ พาคนเข้าหน้า /d/[code] เพื่อกดจอง Aviasales / Google Flights",
      replyText: withLinkReply,
      recommendedCard: bestCard,
    },
  ];

  return {
    parsed,
    provider,
    bestOverallDeal: bestCard,
    exactDateDeal: exactCard,
    bestOneWayOutDeal: bestOneWayCard,
    topAlternatives: cards.slice(0, 6),
    replyOptions,
  };
}

/**
 * Lightweight 1-city scan for comparing up to 3 candidate destinations without
 * exceeding Cloudflare Workers subrequest/timeout budgets.
 */
export async function quickScanLowestPriceForDest(params: {
  origin?: string;
  dest: string;
  depDate?: string;
  retDate?: string;
}): Promise<number | null> {
  const origin = (params.origin || "BKK,DMK").trim().toUpperCase();
  const dest = params.dest.trim().toUpperCase();
  const todayIso = getBangkokTodayIso();
  const depDate = params.depDate && isValidIsoDate(params.depDate) ? params.depDate : addDaysIso(todayIso, 28);
  const retDate = params.retDate && isValidIsoDate(params.retDate) ? params.retDate : addDaysIso(depDate, 4);

  const bundle = getServerCatalogBundle();
  const validation = validateSearchRows(
    [{ id: 1, origin, dest, depDate, retDate }],
    "Round-trip",
    1,
    bundle.macros,
    bundle.primaryHubs,
    bundle.airports
  );

  const specs = validation.specs.slice(0, 4);
  if (specs.length === 0) return null;

  let { results } = await runConcurrentFlightSearch({
    specs,
    tripType: "Round-trip",
    stopFilter: "All Flights",
    plusDays: 1,
    adults: 1,
    children: 0,
    currency: "THB",
    lang: "th",
  });

  if (!results.some((r) => r.status === "OK" && typeof r.reference_price === "number" && r.reference_price > 0)) {
    const fallbackRun = await runConcurrentFlightSearch({
      specs,
      tripType: "Round-trip",
      stopFilter: "All Flights",
      plusDays: 1,
      adults: 1,
      children: 0,
      currency: "THB",
      lang: "th",
      forceDemo: true,
    });
    results = fallbackRun.results;
  }

  const prices = results
    .filter((r) => r.status === "OK" && typeof r.reference_price === "number" && r.reference_price > 0)
    .map((r) => Number(r.reference_price));

  return prices.length > 0 ? Math.min(...prices) : null;
}

/**
 * Generates a daily Facebook Page Post according to FareTarget's Content Pillars.
 */
export async function generateDailyFacebookPostDraft(params: {
  pillar?: FacebookContentPillar;
  routeSlug?: string;
  origin?: string;
  dest?: string;
  depDate?: string;
  retDate?: string;
  siteBaseUrl?: string;
  benchmarkPrice?: number;
}): Promise<SocialPostQueueItem> {
  const startedAt = Date.now();
  const pillar: FacebookContentPillar = params.pillar || "daily_deal";
  const siteBase = (params.siteBaseUrl || process.env.NEXT_PUBLIC_SITE_URL || "https://faretarget.com").replace(
    /\/+$/,
    ""
  );

  const dayIdx = Math.floor(Date.now() / 86_400_000) % SEO_ROUTE_GUIDES.length;
  const destUpper = (params.dest || "").trim().toUpperCase();
  const matchedGuide =
    (params.routeSlug && SEO_ROUTE_GUIDES.find((g) => g.slug === params.routeSlug)) ||
    (destUpper ? SEO_ROUTE_GUIDES.find((g) => g.destCode.toUpperCase() === destUpper) : undefined);
  const guide = matchedGuide || (!destUpper ? SEO_ROUTE_GUIDES[dayIdx] : undefined);

  const origin = (params.origin || "BKK,DMK").trim().toUpperCase();
  const dest = (destUpper || guide?.destCode || "HKG").trim().toUpperCase();
  const todayIso = getBangkokTodayIso();
  const depDate = params.depDate && isValidIsoDate(params.depDate) ? params.depDate : addDaysIso(todayIso, 28);
  const retDate = params.retDate && isValidIsoDate(params.retDate) ? params.retDate : addDaysIso(depDate, 4);

  const bundle = getServerCatalogBundle();
  const validation = validateSearchRows(
    [{ id: 1, origin, dest, depDate, retDate }],
    "Round-trip",
    3,
    bundle.macros,
    bundle.primaryHubs,
    bundle.airports
  );

  const specs = validation.specs.slice(0, 12);
  let { results, provider } = await runConcurrentFlightSearch({
    specs,
    tripType: "Round-trip",
    stopFilter: "All Flights",
    plusDays: 3,
    adults: 1,
    children: 0,
    currency: "THB",
    lang: "th",
  });

  if (
    !results.some(
      (r) => r.status === "OK" && typeof r.reference_price === "number" && r.reference_price > 0
    ) &&
    specs.length > 0
  ) {
    const fallbackRun = await runConcurrentFlightSearch({
      specs,
      tripType: "Round-trip",
      stopFilter: "All Flights",
      plusDays: 3,
      adults: 1,
      children: 0,
      currency: "THB",
      lang: "th",
      forceDemo: true,
    });
    results = fallbackRun.results;
    provider = fallbackRun.provider;
  }

  const searchId = crypto.randomUUID();
  await saveSearchAndDeals({
    searchId,
    req: {
      rows: [{ id: 1, origin, dest, depDate, retDate }],
      tripType: "Round-trip",
      stopFilter: "All Flights",
      plusDays: 3,
      adults: 1,
      children: 0,
      currency: "THB",
      lang: "th",
      triggerSource: "seo_route",
    },
    results,
    durationMs: Date.now() - startedAt,
    meta: { provider, triggerSource: `fb_auto_${pillar}` },
  });

  const priced = results
    .filter((r) => r.status === "OK" && typeof r.reference_price === "number" && r.reference_price > 0)
    .sort((a, b) => (a.reference_price || 999999) - (b.reference_price || 999999));

  const best = priced[0];
  const second = priced.find((r) => r.origin !== best?.origin || r.dest_iata !== best?.dest_iata) || priced[1] || best;

  const origTh = getThaiCityName(best.origin, bundle.airports, best.origin);
  const destTh = getThaiCityName(best.dest_iata, bundle.airports, best.city_name);
  const depTh = formatThaiShortDateCe(best.dep_date, "th");
  const retTh = best.ret_date ? formatThaiShortDateCe(best.ret_date, "th") : "";
  const priceThb = Number(best.reference_price || 0);
  const avgBenchmark =
    params.benchmarkPrice || guide?.benchmarkPrice || guide?.avgRoundTripThb || Math.round(priceThb * 1.25);
  const discountPct = avgBenchmark > priceThb
    ? Math.max(8, Math.round(((avgBenchmark - priceThb) / avgBenchmark) * 100))
    : 15;

  const rawOgPath = buildDealOgImageUrl({ item: best, adults: 1, children: 0 });
  const [pPart, qPart] = rawOgPath.split("?");
  const pngPath = pPart.endsWith(".png") ? pPart : `${pPart}.png`;
  const fbQuery = qPart ? `${qPart}&ratio=1:1` : "ratio=1:1";
  const imageUrl = `${siteBase}${pngPath}?${fbQuery}`;
  const dealUrl = `${siteBase}/d/${best.share_code}?utm_source=facebook&utm_medium=first_comment&utm_campaign=${pillar}`;
  const radarScanUrl = `${siteBase}/?origin=${encodeURIComponent(origin)}&dest=${encodeURIComponent(dest)}&auto=1&utm_source=facebook`;

  const normalizeAirlineLabel = (raw?: string | null) => {
    const clean = String(raw || "").trim();
    if (/^thai$/i.test(clean)) return "Thai Airways";
    if (/^thai\s*\(TG\)$/i.test(clean)) return "Thai Airways (TG)";
    return clean;
  };
  const bestAirlineOut = normalizeAirlineLabel(best.outbound_airline || best.airline_summary);
  const bestAirlineRet = normalizeAirlineLabel(best.return_airline || best.airline_summary);
  const bestAirlineSummary = normalizeAirlineLabel(best.airline_summary);

  let title = "";
  let caption = "";

  if (pillar === "split_hack") {
    const sepPrice = Number(best.separate_total || priceThb);
    const bunPrice = Number(best.bundled_price || Math.round(priceThb * 1.18));
    const diff = Math.abs(bunPrice - sepPrice) || 1450;
    const cheaperMode = sepPrice <= bunPrice ? "ซื้อแยกขาไป-กลับ" : "จองรวมไป-กลับในบุ๊กกิ้งเดียว";

    title = `[Split-Ticket Hack] เทียบตั๋ว ${origTh} ⇄ ${destTh} (${cheaperMode} ประหยัดกว่า ${diff.toLocaleString("en-US")} บ.)`;
    caption = [
      `💡 ทริคจองตั๋ว ${destTh} (${best.dest_iata}) ให้ประหยัดกว่าเดิม!`,
      ``,
      `หลายคนเวลาหาตั๋วไป${destTh} มักกดดูแค่แบบไป-กลับสายการบินเดียว แต่เรดาร์ของ FareTarget ลองสแกนเทียบ "จองรวมไป-กลับ vs ซื้อแยกขา" ช่วงวันที่ ${depTh} - ${retTh} มาให้ดูครับ:`,
      ``,
      `🛫 ขาไป (${best.origin} ➔ ${best.dest_iata}): ${bestAirlineOut} เริ่มต้น ${Number(best.outbound_price || Math.round(priceThb * 0.48)).toLocaleString("en-US")} บาท`,
      `🛬 ขากลับ (${best.dest_iata} ➔ ${best.origin}): ${bestAirlineRet} เริ่มต้น ${Number(best.return_price || Math.round(priceThb * 0.52)).toLocaleString("en-US")} บาท`,
      `✅ สรุป: เลือกแบบ "${cheaperMode}" ได้ราคาเริ่มต้นเพียง ${priceThb.toLocaleString("en-US")} บาท/ท่าน (ประหยัดส่วนต่างได้ราว ${diff.toLocaleString("en-US")} บาท!)`,
      ``,
      `📌 พิกัดลิงก์ดูเวลาบินและสแกนวันเดินทางของคุณ อยู่ในคอมเมนต์แรกนะครับ 👇`,
      ``,
      `#FareTarget #ตั๋วเครื่องบินราคาถูก #ทริคจองตั๋ว #เที่ยว${destTh.replace(/\s+/g, "")}`,
    ].join("\n");
  } else if (pillar === "airport_compare") {
    const secOrigTh = second ? getThaiCityName(second.origin, bundle.airports, second.origin) : origTh;
    const secDestTh = second ? getThaiCityName(second.dest_iata, bundle.airports, second.city_name) : destTh;
    const secPrice = Number(second?.reference_price || Math.round(priceThb * 1.15));

    const routeLabel = guide ? guide.titleTh.replace("ตั๋วเครื่องบิน กรุงเทพฯ → ", "") : `${destTh} (${best.dest_iata})`;
    title = `[Multi-Airport Radar] เทียบสนามบิน ${best.origin}➔${best.dest_iata} vs ${second.origin}➔${second.dest_iata}`;
    caption = [
      `📡 เทียบให้เห็นชัดๆ! บินไปโซน "${routeLabel}" ขึ้น-ลงสนามบินไหนคุ้มสุด?`,
      ``,
      `ระบบ Multi-Airport Radar ของ FareTarget สแกนเทียบทั้งสุวรรณภูมิ (BKK) และดอนเมือง (DMK) พร้อมวันเดินทางใกล้เคียง ±3 วัน ช่วง ${depTh} - ${retTh}:`,
      ``,
      `🥇 อันดับ 1: ${origTh} (${best.origin}) ➔ ${destTh} (${best.dest_iata})`,
      `• สายการบิน: ${best.airline_summary} (${best.stops_label})`,
      `• ราคาไป-กลับเริ่มต้น: ${priceThb.toLocaleString("en-US")} บาท/ท่าน`,
      ``,
      `🥈 อันดับ 2: ${secOrigTh} (${second.origin}) ➔ ${secDestTh} (${second.dest_iata})`,
      `• สายการบิน: ${second.airline_summary} (${second.stops_label})`,
      `• ราคาไป-กลับเริ่มต้น: ${secPrice.toLocaleString("en-US")} บาท/ท่าน`,
      ``,
      `💡 ทริคประจำเส้นทาง: ${guide?.tipsTh[0] || "ลองขยับวันเดินทาง ±3 วันเพื่อเลี่ยงไฟลท์วันศุกร์-อาทิตย์"}`,
      ``,
      `📌 พิกัดลิงก์เช็กตารางเวลาและสแกนวันอื่น ๆ อยู่ในคอมเมนต์แรกครับ 👇`,
      ``,
      `#FareTarget #เทียบตั๋วเครื่องบิน #ตั๋วโปร #เที่ยว${destTh.replace(/\s+/g, "")}`,
    ].join("\n");
  } else if (pillar === "long_haul_deal") {
    title = `[Long-Haul Deal] บินไกล ${origTh} ⇄ ${destTh} (${best.dest_iata}) เริ่มต้น ${priceThb.toLocaleString("en-US")} บาท`;
    caption = [
      `🌍 ดีลบินไกลข้ามทวีป! "${destTh} (${best.dest_iata})" ไป-กลับเริ่มต้น ${priceThb.toLocaleString("en-US")} บาท/ท่าน (ต่ำกว่าราคาอ้างอิงราว ${discountPct}%)`,
      ``,
      `📍 เส้นทาง: ${origTh} (${best.origin}) ⇄ ${destTh} (${best.dest_iata})`,
      `📅 ช่วงวันเดินทางแนะนำ (สแกน ±3 วัน): ${depTh} - ${retTh}`,
      `✈️ สายการบิน: ${bestAirlineSummary} • ${best.stops_label} (${best.times_summary})`,
      `💵 ราคาไป-กลับรวมภาษีโดยประมาณ: ${priceThb.toLocaleString("en-US")} บาท / ท่าน`,
      ``,
      `💡 ทริคบินไกล: ${guide?.tipsTh[0] || "เส้นทางยุโรป/อเมริกา/ออสเตรเลีย การจองแบบไป-กลับมักคุ้มกว่าซื้อแยกขามาก"}`,
      ``,
      `📌 พิกัดลิงก์เช็กราคาสดและสแกนวันเดินทางของคุณ อยู่ในคอมเมนต์แรกครับ 👇`,
      ``,
      `#FareTarget #ตั๋วเครื่องบินยุโรป #ตั๋วบินไกล #${best.dest_iata} #เที่ยว${destTh.replace(/\s+/g, "")}`,
    ].join("\n");
  } else if (pillar === "weekend_escape") {
    title = `[Weekend Escape] ทริปสั้นบินใกล้ ${destTh} (${best.dest_iata}) เริ่มต้น ${priceThb.toLocaleString("en-US")} บาท`;
    caption = [
      `🌴 ทริปสั้นบินใกล้ เที่ยวสบายในไทยและเอเชีย ไม่ต้องลางานเยอะ! "${destTh} (${best.dest_iata})" ไป-กลับเริ่มต้น ${priceThb.toLocaleString("en-US")} บาท/ท่าน`,
      ``,
      `📍 เส้นทาง: ${origTh} (${best.origin}) ⇄ ${destTh} (${best.dest_iata})`,
      `📅 ช่วงวันเดินทางน่าไป (สแกน ±3 วัน): ${depTh} - ${retTh}`,
      `🛫 สายการบิน: ${bestAirlineSummary} • ${best.stops_label} (${best.times_summary})`,
      `💵 ราคาไป-กลับเริ่มต้น: ${priceThb.toLocaleString("en-US")} บาท / ท่าน`,
      ``,
      `✨ ทริคทริปสั้น: ${guide?.tipsTh[0] || "เทียบเวลาบินเช้ากลับดึกทั้งจาก BKK และ DMK เพื่อเก็บเวลาเที่ยวได้เต็มวัน"}`,
      ``,
      `📌 พิกัดลิงก์ดูรอบบินและสแกนวันหยุดของคุณ อยู่ในคอมเมนต์แรกครับ 👇`,
      ``,
      `#FareTarget #เที่ยวใกล้ไทย #ทริปวันหยุด #${best.dest_iata} #เที่ยว${destTh.replace(/\s+/g, "")}`,
    ].join("\n");
  } else {
    title = `[Daily Fare Target] ${origTh} (${best.origin}) ⇄ ${destTh} (${best.dest_iata}) เริ่มต้น ${priceThb.toLocaleString("en-US")} บาท`;
    caption = [
      `🎯 เรดาร์ตรวจพบตั๋วราคาดีประจำวัน! บินไป "${destTh} (${best.dest_iata})" ไป-กลับเริ่มต้น ${priceThb.toLocaleString("en-US")} บาท/ท่าน (ต่ำกว่าค่าเฉลี่ยราว ${discountPct}%)`,
      ``,
      `📍 เส้นทาง: ${origTh} (${best.origin}) ⇄ ${destTh} (${best.dest_iata})`,
      `📅 ช่วงวันเดินทางราคาดีที่สุด (สแกน ±3 วัน): ${depTh} - ${retTh}`,
      `🛫 สายการบิน: ${bestAirlineSummary} • ${best.stops_label} (${best.times_summary})`,
      `💵 ราคาประมาณการไป-กลับ: ${priceThb.toLocaleString("en-US")} บาท / ท่าน`,
      ``,
      `✨ จุดเด่นรูทนี้: ${guide?.tipsTh[0] || "สามารถสแกนเทียบวันใกล้เคียง ±3 วันเพื่อหาวันที่ถูกที่สุดได้ทันที"}`,
      `*(ราคาอ้างอิง ณ เวลาที่สแกน อาจเปลี่ยนแปลงตามที่นั่งว่าง)*`,
      ``,
      `📌 พิกัดลิงก์ดูเที่ยวบินนี้ & สแกนเทียบวันเดินทางของคุณ อยู่ในคอมเมนต์แรกนะครับ 👇`,
      ``,
      `#FareTarget #ตั๋วเครื่องบินราคาถูก #ตั๋วโปร #${best.dest_iata} #เที่ยว${destTh.replace(/\s+/g, "")}`,
    ].join("\n");
  }

  const firstComment = [
    `🔗 ดูรายละเอียดเที่ยวบิน & เช็กราคาสด (Aviasales / Google Flights):`,
    dealUrl,
    ``,
    `🔍 สแกนเทียบวันเดินทางอื่น ๆ (±3 วัน) ของเส้นทางนี้บน FareTarget:`,
    radarScanUrl,
    ``,
    `💚 รับแจ้งเตือนดีลตั๋วเครื่องบินราคาถูกส่งตรงทาง LINE OA: https://lin.ee/ZDP8erz (@463fiumb)`,
  ].join("\n");

  const nowIso = new Date().toISOString();
  const queueItem: SocialPostQueueItem = {
    id: crypto.randomUUID(),
    pillar,
    status: "pending_review",
    title,
    origin: best.origin,
    dest: best.dest_iata,
    dep_date: best.dep_date,
    ret_date: best.ret_date,
    lowest_price_thb: priceThb,
    airline_summary: best.airline_summary,
    share_code: best.share_code || "preview",
    blog_post_id: null,
    image_url: imageUrl,
    caption_text: caption,
    first_comment_text: firstComment,
    fb_page_id: (process.env.FB_PAGE_ID || "").trim(),
    fb_post_id: "",
    fb_comment_id: "",
    error_message: "",
    published_at: null,
    created_at: nowIso,
    updated_at: nowIso,
  };

  await saveSocialQueueItem(queueItem);
  return queueItem;
}

function normalizeSocialQueueRow(row: SocialPostQueueItem): SocialPostQueueItem {
  const inferredPostType: SocialPostType =
    row.post_type === "blog_article" || Boolean(row.blog_post_id) || row.pillar === "travel_news"
      ? "blog_article"
      : "daily_deal";
  const inferredScheduled =
    row.scheduled_for ||
    (row.dep_date && row.dep_date.includes("T") ? row.dep_date : null);
  return {
    ...row,
    post_type: inferredPostType,
    scheduled_for: inferredScheduled,
  };
}

export async function saveSocialQueueItemDetailed(
  rawItem: SocialPostQueueItem
): Promise<{ item: SocialPostQueueItem; schemaMissing: boolean }> {
  const item = normalizeSocialQueueRow(rawItem);
  const existingIdx = localSocialQueue.findIndex((q) => q.id === item.id);
  if (existingIdx >= 0) {
    localSocialQueue[existingIdx] = item;
  } else {
    localSocialQueue.unshift(item);
    if (localSocialQueue.length > 200) localSocialQueue.pop();
  }

  const sb = getSupabaseConfig();
  if (!sb.configured) return { item, schemaMissing: false };

  try {
    const resp = await fetch(`${sb.url}/rest/v1/social_post_queue`, {
      method: "POST",
      headers: {
        ...sbHeaders(sb.key, true),
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify(item),
    });
    if (resp.ok) {
      return { item, schemaMissing: false };
    }
    const errTxt = await resp.text();
    const isColumnMissing =
      resp.status === 400 &&
      (errTxt.includes("PGRST204") ||
        errTxt.includes("post_type") ||
        errTxt.includes("scheduled_for") ||
        errTxt.includes("column"));
    if (isColumnMissing) {
      const legacyPayload: Record<string, unknown> = {
        ...item,
        // Mirror scheduled_for in dep_date so exact scheduled ISO persists even prior to migration 011
        dep_date: item.scheduled_for || item.dep_date || null,
      };
      delete legacyPayload.post_type;
      delete legacyPayload.scheduled_for;
      await fetch(`${sb.url}/rest/v1/social_post_queue`, {
        method: "POST",
        headers: {
          ...sbHeaders(sb.key, true),
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify(legacyPayload),
      });
      return { item, schemaMissing: true };
    }
  } catch {
    // Non-fatal fallback
  }
  return { item, schemaMissing: false };
}

export async function saveSocialQueueItem(item: SocialPostQueueItem): Promise<SocialPostQueueItem> {
  const res = await saveSocialQueueItemDetailed(item);
  return res.item;
}

export async function deleteSocialQueueItem(id: string): Promise<boolean> {
  const cleanId = (id || "").trim();
  if (!cleanId) return false;
  const idx = localSocialQueue.findIndex((q) => q.id === cleanId);
  if (idx >= 0) localSocialQueue.splice(idx, 1);

  const sb = getSupabaseConfig();
  if (!sb.configured) return true;

  try {
    const resp = await fetch(
      `${sb.url}/rest/v1/social_post_queue?id=eq.${encodeURIComponent(cleanId)}`,
      {
        method: "DELETE",
        headers: sbHeaders(sb.key),
      }
    );
    return resp.ok;
  } catch {
    return false;
  }
}

export async function listSocialQueueItems(limit = 50): Promise<SocialPostQueueItem[]> {
  const sb = getSupabaseConfig();
  if (sb.configured) {
    try {
      const resp = await fetch(
        `${sb.url}/rest/v1/social_post_queue?select=*&order=created_at.desc&limit=${limit}`,
        { headers: sbHeaders(sb.key) }
      );
      if (resp.ok) {
        const rows = (await resp.json()) as SocialPostQueueItem[];
        if (Array.isArray(rows)) return rows.map(normalizeSocialQueueRow);
      }
    } catch {
      // Fallback to local memory
    }
  }
  return localSocialQueue.slice(0, limit).map(normalizeSocialQueueRow);
}

export function normalizePublicFacebookImageUrl(rawUrl: string, siteBaseUrl?: string): string {
  const clean = (rawUrl || "").trim();
  if (!clean) return "";
  const prodBase = (siteBaseUrl || process.env.NEXT_PUBLIC_SITE_URL || "https://faretarget.com")
    .trim()
    .replace(/\/+$/, "");
  const effectiveBase = prodBase.includes("localhost") ? "https://faretarget.com" : prodBase;
  if (clean.startsWith("/")) {
    return `${effectiveBase}${clean}`;
  }
  return clean;
}

export function buildBlogUtmUrl(params: {
  slug: string;
  lang?: "th" | "en";
  siteBaseUrl?: string;
}): string {
  const base = (params.siteBaseUrl || process.env.NEXT_PUBLIC_SITE_URL || "https://faretarget.com")
    .trim()
    .replace(/\/+$/, "");
  const effectiveBase = base.includes("localhost") ? "https://faretarget.com" : base;
  const prefix = params.lang === "en" ? "/en/blog" : "/blog";
  return `${effectiveBase}${prefix}/${encodeURIComponent(params.slug)}?utm_source=facebook&utm_medium=social&utm_campaign=blog_auto`;
}

export function buildBlogFirstCommentText(params: {
  slug: string;
  lang?: "th" | "en";
  siteBaseUrl?: string;
}): string {
  const utmUrl = buildBlogUtmUrl(params);
  if (params.lang === "en") {
    return [
      "Read the full travel research guide and scan live flight fares on FareTarget:",
      utmUrl,
    ].join("\n");
  }
  return [
    "อ่านบทความฉบับเต็มพร้อมตารางเปรียบเทียบและสแกนราคาตั๋วสดได้ที่ลิงก์นี้ครับ:",
    utmUrl,
  ].join("\n");
}

function stripUrlsAndMarkdown(input: string): string {
  return (input || "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\[(ad|scan|youtube)[^\]]*\]/gi, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/[*_`>#|]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function buildDeterministicBlogFacebookCaption(params: {
  h1: string;
  meta_description?: string;
  excerpt?: string;
  content_markdown?: string;
  lang?: "th" | "en";
}): string {
  const isEn = params.lang === "en";
  const headings = Array.from((params.content_markdown || "").matchAll(/^##\s+(.+)$/gm))
    .map((m) => m[1].replace(/^\d+\.\s*/, "").trim())
    .filter((h) => !/methodology|ระเบียบวิธี/i.test(h))
    .slice(0, 3);

  const summarySource = stripUrlsAndMarkdown(params.excerpt || params.meta_description || "");
  const bulletLines =
    headings.length >= 2
      ? headings.map((h) => `• ${h}`)
      : isEn
        ? [
            "• Transparent fare breakdown: outbound, return & round-trip",
            "• Side-by-side airline, airport & baggage cost comparison",
            "• Flexible ±3 days scan strategy for the lowest total price",
          ]
        : [
            "• เทียบราคาตั๋วขาไป ขากลับ และไป-กลับอย่างละเอียด",
            "• สรุปเงื่อนไขสนามบิน น้ำหนักกระเป๋า และค่าธรรมเนียมครบจบ",
            "• เทคนิคสแกน ±3 วันเพื่อจับจังหวะตั๋วราคาคุ้มที่สุด",
          ];

  if (isEn) {
    return [
      params.h1.trim(),
      summarySource ? `\n${summarySource.slice(0, 180)}` : "",
      "",
      ...bulletLines,
      "",
      "Read the full breakdown via the link in the first comment below.",
      "#FareTarget #FlightDeals #TravelResearch",
    ]
      .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
      .join("\n");
  }

  return [
    params.h1.trim(),
    summarySource ? `\n${summarySource.slice(0, 180)}` : "",
    "",
    ...bulletLines,
    "",
    "อ่านสรุปฉบับเต็มพร้อมปุ่มสแกนราคาตั๋วสด ได้ที่ลิงก์ในคอมเมนต์แรกได้เลยครับ",
    "#FareTarget #ตั๋วเครื่องบิน #วางแผนเดินทาง #เที่ยวต่างประเทศ",
  ]
    .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
    .join("\n");
}

export async function generateBlogFacebookDraftCopy(params: {
  h1: string;
  meta_description?: string;
  excerpt?: string;
  content_markdown?: string;
  slug: string;
  lang?: "th" | "en";
  siteBaseUrl?: string;
}): Promise<{ caption_text: string; first_comment_text: string; generatedBy: "gemini" | "template" }> {
  const first_comment_text = buildBlogFirstCommentText({
    slug: params.slug,
    lang: params.lang,
    siteBaseUrl: params.siteBaseUrl,
  });
  const fallbackCaption = buildDeterministicBlogFacebookCaption(params);

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return { caption_text: fallbackCaption, first_comment_text, generatedBy: "template" };
  }

  const textModel = (process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash-lite").trim();
  const langLabel = params.lang === "en" ? "English" : "Thai";
  const prompt = `Write an engaging, high-reach Facebook Page post caption in ${langLabel} summarizing the FareTarget blog guide below.
Title: ${params.h1}
Summary: ${stripUrlsAndMarkdown(params.excerpt || params.meta_description || "").slice(0, 320)}
Article Excerpt:
${stripUrlsAndMarkdown(params.content_markdown || "").slice(0, 2200)}

Strict Rules:
1. Structure:
   - Hook headline (1–2 punchy lines grabbing traveler attention)
   - 3 concise bullet points (using "• ") summarizing the key insights or fare context
   - 1 closing sentence directing readers to check the full article & fare link in the FIRST COMMENT below
   - 3–4 relevant hashtags at the end
2. **NEVER include any URL, website domain (such as faretarget.com or https://...), or markdown link in the caption** to protect Facebook organic reach.
3. Keep raw emojis ZERO or minimal clean text — prefer crisp bullet points without clutter.
4. Output JSON only: {"caption_text":"..."}`;

  try {
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(textModel)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4, responseMimeType: "application/json" },
        }),
        signal: AbortSignal.timeout(12_000),
      }
    );
    if (!resp.ok) {
      return { caption_text: fallbackCaption, first_comment_text, generatedBy: "template" };
    }
    const data = (await resp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = JSON.parse(raw) as { caption_text?: string };
    const cleanCaption = (parsed.caption_text || "")
      .replace(/https?:\/\/\S+/gi, "")
      .replace(/\bfaretarget\.com\S*/gi, "FareTarget")
      .trim();
    if (cleanCaption.length >= 40) {
      return { caption_text: cleanCaption, first_comment_text, generatedBy: "gemini" };
    }
  } catch {
    // Fallback below
  }

  return { caption_text: fallbackCaption, first_comment_text, generatedBy: "template" };
}

export async function publishToFacebookPageWithFirstComment(params: {
  imageUrl: string;
  captionText: string;
  firstCommentText?: string;
  pageIdOverride?: string;
  pageAccessTokenOverride?: string;
}): Promise<FacebookPublishResult> {
  const pageId = (params.pageIdOverride || process.env.FB_PAGE_ID || "").trim();
  const accessToken = (params.pageAccessTokenOverride || process.env.FB_PAGE_ACCESS_TOKEN || "").trim();

  if (!pageId || !accessToken) {
    return {
      published: false,
      mode: "dry_run_unconfigured",
      error:
        "ยังไม่ได้ตั้งค่า FB_PAGE_ID หรือ FB_PAGE_ACCESS_TOKEN ใน .env.local (คุณสามารถคัดลอกรูปการ์ดและแคปชันไปโพสต์ด้วยตัวเอง หรือใส่ Token เพื่อให้โพสต์อัตโนมัติ 100%)",
    };
  }

  try {
    const photoEndpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/photos`;
    const photoBody = new URLSearchParams({
      url: params.imageUrl,
      message: params.captionText,
      published: "true",
      access_token: accessToken,
    });

    const photoResp = await fetch(photoEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: photoBody,
      signal: AbortSignal.timeout(15000),
    });

    const photoData = (await photoResp.json()) as {
      id?: string;
      post_id?: string;
      error?: { message?: string; code?: number };
    };

    if (!photoResp.ok || (!photoData.post_id && !photoData.id)) {
      return {
        published: false,
        mode: "error",
        pageId,
        error: photoData.error?.message || `Facebook Photo API failed (HTTP ${photoResp.status})`,
      };
    }

    const postId = photoData.post_id || photoData.id!;
    let commentId: string | undefined;

    if (params.firstCommentText && params.firstCommentText.trim()) {
      try {
        const commentEndpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(postId)}/comments`;
        const commentBody = new URLSearchParams({
          message: params.firstCommentText.trim(),
          access_token: accessToken,
        });
        const commentResp = await fetch(commentEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: commentBody,
          signal: AbortSignal.timeout(10000),
        });
        if (commentResp.ok) {
          const commentData = (await commentResp.json()) as { id?: string };
          commentId = commentData.id;
        }
      } catch {
        // Non-fatal
      }
    }

    return {
      published: true,
      mode: "graph_api",
      pageId,
      postId,
      commentId,
      permalinkUrl: `https://www.facebook.com/${postId}`,
    };
  } catch (err) {
    return {
      published: false,
      mode: "error",
      pageId,
      error: err instanceof Error ? err.message : "Facebook Graph API network error",
    };
  }
}
