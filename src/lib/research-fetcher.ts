import { extractYouTubeId } from "@/lib/blog-markdown";
import { runConcurrentFlightSearch } from "@/lib/flight-provider";
import { SEO_ROUTE_GUIDES, type SeoRouteGuide } from "@/lib/seo-routes";
import { getServerCatalogBundle } from "@/lib/server-catalog";
import type { FlightResultItem, TripType } from "@/lib/types";
import { addDaysIso, getBangkokTodayIso, validateSearchRows } from "@/lib/validation";

export type ReferenceSourceKind =
  | "youtube_video"
  | "tiktok_post"
  | "facebook_post"
  | "instagram_post"
  | "article"
  | "blocked";

export interface ReferenceExtract {
  url: string;
  domain: string;
  sourceKind: ReferenceSourceKind;
  title: string;
  authorName?: string;
  description: string;
  headings: string[];
  excerpt: string;
  canonicalVideoUrl?: string;
  youtubeVideoId?: string;
  fetched: boolean;
  error?: string;
}

export interface FlightBenchmarkSummary {
  origin: string;
  dest: string;
  depDate: string;
  retDate: string;
  tripType: TripType;
  directionLabel: string;
  surveyDateRange: string;
  taxAndBaggageNote: string;
  provider: "travelpayouts" | "demo";
  lowestPriceThb: number | null;
  topOffers: Array<{
    origin: string;
    destIata: string;
    city: string;
    priceThb: number | null;
    tripType: TripType;
    direction: "outbound" | "return" | "round_trip";
    outboundPriceThb: number | null;
    returnPriceThb: number | null;
    bundledRoundTripPriceThb: number | null;
    taxIncludedNote: string;
    baggageNote: string;
    airline: string;
    stops: string;
    times: string;
    scanDate: string;
    retDate: string | null;
  }>;
  routeGuide: SeoRouteGuide | null;
}

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^0\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^::1$/,
  /^fc/i,
  /^fd/i,
  /^fe80:/i,
  /\.local$/i,
  /\.internal$/i,
];

export function assertSafeExternalUrl(rawUrl: string): URL {
  const parsed = new URL((rawUrl || "").trim());
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("รองรับเฉพาะ URL แบบ http:// หรือ https:// เท่านั้น");
  }
  if (parsed.username || parsed.password) {
    throw new Error("ไม่อนุญาตให้ใช้ URL ที่มี credentials");
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, "");
  if (!hostname || PRIVATE_HOST_PATTERNS.some((re) => re.test(hostname))) {
    throw new Error(`ไม่อนุญาตให้ดึงข้อมูลจาก Host ภายใน (${hostname})`);
  }
  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&nbsp;/g, " ");
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function extractMetaContent(html: string, keys: string[]): string {
  for (const key of keys) {
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m1 = new RegExp(
      `<meta[^>]+(?:name|property)=["']${escaped}["'][^>]+content=["']([\\s\\S]*?)["'][^>]*>`,
      "i"
    ).exec(html);
    if (m1?.[1]) return stripTags(m1[1]);
    const m2 = new RegExp(
      `<meta[^>]+content=["']([\\s\\S]*?)["'][^>]+(?:name|property)=["']${escaped}["'][^>]*>`,
      "i"
    ).exec(html);
    if (m2?.[1]) return stripTags(m2[1]);
  }
  return "";
}

function extractJsonLdSummary(html: string): string {
  const blocks: string[] = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null && blocks.length < 3) {
    try {
      const parsed = JSON.parse(m[1].trim()) as unknown;
      const nodes = Array.isArray(parsed) ? parsed : [parsed];
      for (const n of nodes) {
        if (!n || typeof n !== "object") continue;
        const obj = n as Record<string, unknown>;
        const parts = [obj.headline, obj.description, obj.articleBody]
          .filter((v) => typeof v === "string" && v.trim())
          .map((v) => String(v).trim());
        if (parts.length > 0) {
          blocks.push(parts.join(" — ").slice(0, 1200));
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return blocks.join(" | ").slice(0, 1600);
}

function isTikTokHost(host: string): boolean {
  const h = host.toLowerCase();
  return h === "tiktok.com" || h.endsWith(".tiktok.com");
}

function isFacebookHost(host: string): boolean {
  const h = host.toLowerCase();
  return (
    h === "facebook.com" ||
    h.endsWith(".facebook.com") ||
    h === "fb.com" ||
    h.endsWith(".fb.com") ||
    h === "fb.watch"
  );
}

function isInstagramHost(host: string): boolean {
  const h = host.toLowerCase();
  return h === "instagram.com" || h.endsWith(".instagram.com") || h === "instagr.am";
}

function detectLoginGate(finalUrl: string, html: string): boolean {
  const urlLow = finalUrl.toLowerCase();
  if (
    urlLow.includes("/accounts/login") ||
    urlLow.includes("/login.php") ||
    urlLow.includes("facebook.com/login")
  ) {
    return true;
  }
  const low = html.slice(0, 20_000).toLowerCase();
  return (
    low.includes("log into facebook") ||
    low.includes("log in to continue") ||
    low.includes("login • instagram")
  );
}

async function fetchYouTubeExtract(safeUrl: URL, vid: string): Promise<ReferenceExtract> {
  const canonicalVideoUrl = `https://www.youtube.com/watch?v=${vid}`;
  let title = `YouTube Video (${vid})`;
  let authorName = "";
  let description = "";

  try {
    const oembedResp = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalVideoUrl)}&format=json`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (oembedResp.ok) {
      const ojson = (await oembedResp.json()) as { title?: string; author_name?: string };
      if (ojson.title) title = ojson.title.trim();
      if (ojson.author_name) authorName = ojson.author_name.trim();
    }
  } catch {
    // Non-fatal; fallback to page meta
  }

  try {
    const htmlResp = await fetch(canonicalVideoUrl, {
      headers: {
        "User-Agent": "FareTargetResearchBot/1.0 (+https://faretarget.com)",
        Accept: "text/html",
        "Accept-Language": "th,en;q=0.9",
      },
      signal: AbortSignal.timeout(6500),
    });
    if (htmlResp.ok) {
      const html = (await htmlResp.text()).slice(0, 220_000);
      const ogTitle = extractMetaContent(html, ["og:title", "twitter:title"]);
      const ogDesc = extractMetaContent(html, ["og:description", "description"]);
      if (ogTitle && title.startsWith("YouTube Video")) title = ogTitle;
      if (ogDesc) description = ogDesc.slice(0, 900);
    }
  } catch {
    // Non-fatal; Gemini multimodal fileUri still handles public YouTube videos
  }

  const excerptParts = [
    authorName ? `ช่อง YouTube: ${authorName}` : "",
    description ? `คำอธิบายคลิป: ${description}` : "",
  ].filter(Boolean);

  return {
    url: safeUrl.toString(),
    domain: "youtube.com",
    sourceKind: "youtube_video",
    title,
    authorName: authorName || undefined,
    description: description.slice(0, 320),
    headings: authorName ? [authorName] : [],
    excerpt:
      excerptParts.join(" — ").slice(0, 2400) ||
      `Public YouTube Video (${canonicalVideoUrl})`,
    canonicalVideoUrl,
    youtubeVideoId: vid,
    fetched: true,
  };
}

async function fetchTikTokExtract(safeUrl: URL): Promise<ReferenceExtract> {
  let targetUrl = safeUrl.toString();
  let oembedTitle = "";
  let authorName = "";

  // Resolve short vm.tiktok.com / vt.tiktok.com links if possible
  if (/^(vm|vt)\.tiktok\.com$/i.test(safeUrl.hostname)) {
    try {
      const headResp = await fetch(targetUrl, {
        method: "GET",
        redirect: "follow",
        headers: { "User-Agent": "FareTargetResearchBot/1.0 (+https://faretarget.com)" },
        signal: AbortSignal.timeout(6000),
      });
      if (headResp.url) {
        assertSafeExternalUrl(headResp.url);
        targetUrl = headResp.url.split("?")[0];
      }
    } catch {
      // Keep original URL
    }
  }

  let oembedResponded = false;
  try {
    const oeResp = await fetch(
      `https://www.tiktok.com/oembed?url=${encodeURIComponent(targetUrl)}`,
      { signal: AbortSignal.timeout(6500) }
    );
    if (oeResp.ok) {
      oembedResponded = true;
      const oe = (await oeResp.json()) as { title?: string; author_name?: string };
      if (oe.title) oembedTitle = oe.title.trim();
      if (oe.author_name) authorName = oe.author_name.trim();
    }
  } catch {
    // Try fallback message below
  }

  if (oembedTitle || authorName) {
    return {
      url: targetUrl,
      domain: "tiktok.com",
      sourceKind: "tiktok_post",
      title: oembedTitle ? oembedTitle.slice(0, 140) : `TikTok by ${authorName}`,
      authorName: authorName || undefined,
      description: oembedTitle.slice(0, 320),
      headings: authorName ? [`@${authorName}`] : [],
      excerpt: `แคปชั่นโพสต์ TikTok${authorName ? ` (@${authorName})` : ""}: ${oembedTitle || "(ไม่มีแคปชั่น)"} (หมายเหตุ: ดึงได้เฉพาะข้อความแคปชั่นสาธารณะ ยังไม่ถอดเสียงพูดในคลิป)`,
      fetched: true,
    };
  }

  return {
    url: targetUrl,
    domain: safeUrl.hostname,
    sourceKind: "tiktok_post",
    title: "TikTok Video/Post",
    description: "",
    headings: [],
    excerpt: "",
    fetched: false,
    error: oembedResponded
      ? "TikTok oEmbed ตอบกลับเฉพาะตัวเล่นวิดีโอ (ไม่มีแคปชั่น/สคริปต์) — กรุณาก๊อปข้อความจากคลิปมาวางในช่อง 'ข้อความคัดลอกเพิ่ม'"
      : "TikTok ไม่คืนข้อมูล oEmbed (อาจเป็นบัญชีส่วนตัว คลิปล็อกสิทธิ์ หรือลิงก์สั้นถูกจำกัด) — แนะนำก๊อปข้อความจากโพสต์มาวางเพิ่ม",
  };
}

async function fetchMetaSocialExtract(
  safeUrl: URL,
  kind: "facebook_post" | "instagram_post"
): Promise<ReferenceExtract> {
  const token = (process.env.META_OEMBED_TOKEN || "").trim();
  const label = kind === "instagram_post" ? "Instagram" : "Facebook";

  if (token) {
    const endpoint =
      kind === "instagram_post"
        ? `https://graph.facebook.com/v21.0/instagram_oembed?url=${encodeURIComponent(safeUrl.toString())}&access_token=${encodeURIComponent(token)}`
        : `https://graph.facebook.com/v21.0/oembed_post?url=${encodeURIComponent(safeUrl.toString())}&access_token=${encodeURIComponent(token)}`;
    try {
      const mResp = await fetch(endpoint, { signal: AbortSignal.timeout(6500) });
      if (mResp.ok) {
        const mj = (await mResp.json()) as { author_name?: string; title?: string; html?: string };
        const htmlSnippet = mj.html ? stripTags(mj.html).slice(0, 1500) : "";
        const text = mj.title || htmlSnippet;
        if (text) {
          return {
            url: safeUrl.toString(),
            domain: safeUrl.hostname,
            sourceKind: kind,
            title: text.slice(0, 140),
            authorName: mj.author_name || undefined,
            description: text.slice(0, 300),
            headings: [],
            excerpt: text,
            fetched: true,
          };
        }
      }
    } catch {
      // Fall through to honest public metadata attempt
    }
  }

  try {
    const resp = await fetch(safeUrl.toString(), {
      headers: {
        "User-Agent": "FareTargetResearchBot/1.0 (+https://faretarget.com)",
        Accept: "text/html,application/xhtml+xml;q=0.9",
        "Accept-Language": "th,en;q=0.9",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(7000),
    });
    const finalUrl = resp.url || safeUrl.toString();
    assertSafeExternalUrl(finalUrl);
    if (!resp.ok) {
      return {
        url: safeUrl.toString(),
        domain: safeUrl.hostname,
        sourceKind: kind,
        title: `${label} Post`,
        description: "",
        headings: [],
        excerpt: "",
        fetched: false,
        error: `${label} จำกัดการเข้าถึงจากเซิร์ฟเวอร์ (HTTP ${resp.status}) — กรุณาก๊อปข้อความโพสต์มาวางในช่อง 'ข้อความคัดลอกเพิ่ม'`,
      };
    }
    const html = (await resp.text()).slice(0, 180_000);
    if (detectLoginGate(finalUrl, html)) {
      return {
        url: safeUrl.toString(),
        domain: safeUrl.hostname,
        sourceKind: kind,
        title: `${label} Login Required`,
        description: "",
        headings: [],
        excerpt: "",
        fetched: false,
        error: `${label} บังคับให้ล็อกอินก่อนอ่านโพสต์ — กรุณาก๊อปข้อความโพสต์มาวางในช่อง 'ข้อความคัดลอกเพิ่ม'`,
      };
    }
    const ogTitle = extractMetaContent(html, ["og:title", "twitter:title"]);
    const ogDesc = extractMetaContent(html, ["og:description", "description"]);
    const combined = [ogTitle, ogDesc].filter(Boolean).join(" — ");
    if (ogDesc.length >= 25) {
      return {
        url: safeUrl.toString(),
        domain: safeUrl.hostname,
        sourceKind: kind,
        title: (ogTitle || `${label} Public Post`).slice(0, 150),
        description: ogDesc.slice(0, 320),
        headings: [],
        excerpt: combined.slice(0, 1800),
        fetched: true,
      };
    }
    return {
      url: safeUrl.toString(),
      domain: safeUrl.hostname,
      sourceKind: kind,
      title: ogTitle || `${label} Post`,
      description: ogDesc,
      headings: [],
      excerpt: "",
      fetched: false,
      error: `${label} ไม่แสดงเนื้อหาโพสต์แบบสาธารณะ (ต้องล็อกอินหรือตั้ง META_OEMBED_TOKEN) — แนะนำก๊อปข้อความวางเพิ่ม`,
    };
  } catch (err) {
    return {
      url: safeUrl.toString(),
      domain: safeUrl.hostname,
      sourceKind: kind,
      title: `${label} Post`,
      description: "",
      headings: [],
      excerpt: "",
      fetched: false,
      error: err instanceof Error ? err.message : `${label} fetch error`,
    };
  }
}

export async function fetchReferenceUrlExtract(rawUrl: string): Promise<ReferenceExtract> {
  let safeUrl: URL;
  try {
    safeUrl = assertSafeExternalUrl(rawUrl);
  } catch (err) {
    return {
      url: rawUrl,
      domain: rawUrl,
      sourceKind: "blocked",
      title: rawUrl,
      description: "",
      headings: [],
      excerpt: "",
      fetched: false,
      error: err instanceof Error ? err.message : "Invalid reference URL",
    };
  }

  // 1. Dedicated Public Video / Social Handlers
  const ytId = extractYouTubeId(safeUrl.toString());
  if (ytId) {
    return fetchYouTubeExtract(safeUrl, ytId);
  }
  if (isTikTokHost(safeUrl.hostname)) {
    return fetchTikTokExtract(safeUrl);
  }
  if (isFacebookHost(safeUrl.hostname)) {
    return fetchMetaSocialExtract(safeUrl, "facebook_post");
  }
  if (isInstagramHost(safeUrl.hostname)) {
    return fetchMetaSocialExtract(safeUrl, "instagram_post");
  }

  // 2. General Editorial Web Article Extraction (article/main priority + OpenGraph + JSON-LD)
  try {
    const resp = await fetch(safeUrl.toString(), {
      headers: {
        "User-Agent": "FareTargetResearchBot/1.0 (+https://faretarget.com)",
        Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
        "Accept-Language": "th,en;q=0.9",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(7500),
    });

    const finalUrlStr = resp.url || safeUrl.toString();
    assertSafeExternalUrl(finalUrlStr);
    const finalHost = new URL(finalUrlStr).hostname;

    if (!resp.ok) {
      return {
        url: safeUrl.toString(),
        domain: finalHost,
        sourceKind: "article",
        title: safeUrl.hostname,
        description: "",
        headings: [],
        excerpt: "",
        fetched: false,
        error: `HTTP ${resp.status}`,
      };
    }

    const ctype = (resp.headers.get("content-type") || "").toLowerCase();
    if (!ctype.includes("text/") && !ctype.includes("html") && !ctype.includes("xml")) {
      return {
        url: safeUrl.toString(),
        domain: finalHost,
        sourceKind: "article",
        title: safeUrl.hostname,
        description: "",
        headings: [],
        excerpt: "",
        fetched: false,
        error: `Unsupported content-type: ${ctype}`,
      };
    }

    const rawText = (await resp.text()).slice(0, 260_000);
    const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(rawText);
    const ogTitle = extractMetaContent(rawText, ["og:title", "twitter:title"]);
    const title = (ogTitle || (titleMatch ? stripTags(titleMatch[1]) : "") || finalHost).slice(0, 160);

    const description = extractMetaContent(rawText, [
      "og:description",
      "description",
      "twitter:description",
    ]).slice(0, 320);

    const jsonLd = extractJsonLdSummary(rawText);

    const headings: string[] = [];
    const hRe = /<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi;
    let hm: RegExpExecArray | null;
    while ((hm = hRe.exec(rawText)) !== null && headings.length < 10) {
      const cleaned = stripTags(hm[1]);
      if (cleaned.length >= 4) headings.push(cleaned.slice(0, 120));
    }

    // Remove noisy layout/chrome tags before extracting main text
    const cleanedHtml = rawText
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
      .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
      .replace(/<aside[\s\S]*?<\/aside>/gi, " ");

    const articleMatch =
      /<article[^>]*>([\s\S]*?)<\/article>/i.exec(cleanedHtml) ||
      /<main[^>]*>([\s\S]*?)<\/main>/i.exec(cleanedHtml);
    const primaryBody = stripTags(articleMatch ? articleMatch[1] : cleanedHtml);
    const excerpt = [jsonLd, primaryBody].filter(Boolean).join(" — ").slice(0, 3200);

    return {
      url: safeUrl.toString(),
      domain: finalHost,
      sourceKind: "article",
      title,
      description,
      headings,
      excerpt,
      fetched: true,
    };
  } catch (err) {
    return {
      url: safeUrl.toString(),
      domain: safeUrl.hostname,
      sourceKind: "article",
      title: safeUrl.hostname,
      description: "",
      headings: [],
      excerpt: "",
      fetched: false,
      error: err instanceof Error ? err.message : "Fetch timeout",
    };
  }
}

function pickMatchingRouteGuide(originRaw: string, destRaw: string, topic: string): SeoRouteGuide | null {
  const destUpper = (destRaw || "").toUpperCase();
  const topicLow = (topic || "").toLowerCase();

  if (destUpper) {
    const exact = SEO_ROUTE_GUIDES.find(
      (g) =>
        g.destCode.toUpperCase() === destUpper ||
        g.slug.toUpperCase().includes(destUpper) ||
        g.titleEn.toUpperCase().includes(destUpper)
    );
    if (exact) return exact;
  }

  for (const g of SEO_ROUTE_GUIDES) {
    if (
      topicLow.includes("โตเกียว") ||
      topicLow.includes("nrt") ||
      topicLow.includes("hnd") ||
      topicLow.includes("narita")
    ) {
      if (g.destCode === "METRO_TYO") return g;
    }
    if (topicLow.includes("โอซาก้า") || topicLow.includes("kix") || topicLow.includes("osaka")) {
      if (g.destCode === "METRO_OSA") return g;
    }
    if (topicLow.includes("เกาหลี") || topicLow.includes("โซล") || topicLow.includes("icn") || topicLow.includes("pus")) {
      if (g.destCode === "COUNTRY_KR") return g;
    }
    if (topicLow.includes("ไทเป") || topicLow.includes("ไต้หวัน") || topicLow.includes("tpe")) {
      if (g.destCode === "COUNTRY_TW") return g;
    }
    if (topicLow.includes("สิงคโปร์") || topicLow.includes("sin")) {
      if (g.destCode === "SIN") return g;
    }
    if (topicLow.includes("ฮ่องกง") || topicLow.includes("hkg")) {
      if (g.destCode === "HKG") return g;
    }
    if (topicLow.includes("เวียดนาม") || topicLow.includes("ดานัง") || topicLow.includes("han") || topicLow.includes("dad")) {
      if (g.destCode === "COUNTRY_VN") return g;
    }
  }

  if (originRaw.includes("BKK") && destUpper === "METRO_TYO") {
    return SEO_ROUTE_GUIDES[0];
  }
  return null;
}

function isLowCostAirlineName(airline: string): boolean {
  return /airasia|lion|vietjet|scoot|peach|zipair|jeju|t'way|jin air|air busan|spring|hk express|cebu|jetstar|nok/i.test(
    airline || ""
  );
}

export async function fetchRoutePriceBenchmarks(params: {
  origin?: string;
  dest?: string;
  topic?: string;
  tripType?: TripType;
  includeLiveFares?: boolean;
}): Promise<FlightBenchmarkSummary> {
  const origin = (params.origin || "BKK,DMK").trim().toUpperCase();
  const routeGuide = pickMatchingRouteGuide(origin, params.dest || "", params.topic || "");
  const dest = (params.dest || routeGuide?.destCode || "METRO_TYO").trim().toUpperCase();
  const tripType: TripType = params.tripType === "One-way" ? "One-way" : "Round-trip";

  const today = getBangkokTodayIso();
  const depDate = addDaysIso(today, 28);
  const retDate = addDaysIso(depDate, 5);
  const directionLabel =
    tripType === "One-way"
      ? "One-way Outbound (ราคาเที่ยวเดียว ขาไปเท่านั้น)"
      : "Round-trip (ราคาไป-กลับ ทั้งสองขา)";
  const surveyDateRange =
    tripType === "One-way"
      ? `${depDate} (±3 วัน, สำรวจ ณ วันที่ ${today})`
      : `${depDate} ถึง ${retDate} (±3 วัน, สำรวจ ณ วันที่ ${today})`;
  const taxAndBaggageNote =
    "ราคาอ้างอิงรวมภาษีสนามบินและค่าธรรมเนียมพื้นฐานแล้ว สายการบิน Full-Service มักรวมสัมภาระโหลดใต้เครื่อง 20–30 กก. ส่วน Low-Cost รวมเฉพาะกระเป๋าถือขึ้นเครื่อง 7 กก. (โหลดกระเป๋าและเลือกที่นั่งมีค่าใช้จ่ายเพิ่ม)";

  if (params.includeLiveFares === false || !dest) {
    return {
      origin,
      dest,
      depDate,
      retDate,
      tripType,
      directionLabel,
      surveyDateRange,
      taxAndBaggageNote,
      provider: "demo",
      lowestPriceThb: routeGuide?.avgRoundTripThb ?? null,
      topOffers: [],
      routeGuide,
    };
  }

  try {
    const bundle = getServerCatalogBundle();
    const { errors, specs } = validateSearchRows(
      [
        {
          id: 1,
          origin: origin === "METRO_BKK" ? "BKK,DMK" : origin,
          dest,
          depDate,
          retDate,
        },
      ],
      tripType,
      3,
      bundle.macros || {},
      bundle.primaryHubs || {},
      bundle.airports || {}
    );

    if (errors.length > 0 || specs.length === 0) {
      return {
        origin,
        dest,
        depDate,
        retDate,
        tripType,
        directionLabel,
        surveyDateRange,
        taxAndBaggageNote,
        provider: "demo",
        lowestPriceThb: routeGuide?.avgRoundTripThb ?? null,
        topOffers: [],
        routeGuide,
      };
    }

    const cappedSpecs = specs.slice(0, 6);
    const { results, provider } = await runConcurrentFlightSearch({
      specs: cappedSpecs,
      tripType,
      stopFilter: "All Flights",
      plusDays: 3,
      adults: 1,
      children: 0,
      currency: "THB",
      lang: "th",
    });

    const okItems = results.filter(
      (item: FlightResultItem) => item.status === "OK" && typeof item.reference_price === "number"
    );

    const topOffers = okItems.slice(0, 6).map((item) => {
      const isLcc = isLowCostAirlineName(item.airline_summary);
      return {
        origin: item.origin,
        destIata: item.dest_iata,
        city: item.city_name,
        priceThb: item.reference_price,
        tripType: item.trip_type,
        direction: item.trip_type === "One-way" ? ("outbound" as const) : ("round_trip" as const),
        outboundPriceThb: item.outbound_price > 0 ? item.outbound_price : null,
        returnPriceThb: item.return_price > 0 ? item.return_price : null,
        bundledRoundTripPriceThb: item.bundled_price > 0 ? item.bundled_price : null,
        taxIncludedNote: "รวมภาษีสนามบินและค่าธรรมเนียมพื้นฐานแล้ว (ขึ้นกับช่วงเวลาที่จอง)",
        baggageNote: isLcc
          ? "Low-Cost: รวมถือขึ้นเครื่อง 7 กก. (โหลดกระเป๋า 20 กก. ซื้อเพิ่ม)"
          : "Full-Service: โดยทั่วไปรวมสัมภาระโหลดใต้เครื่อง 20–30 กก.",
        airline: item.airline_summary,
        stops: item.stops_label,
        times: item.times_summary,
        scanDate: item.dep_date,
        retDate: item.ret_date,
      };
    });

    return {
      origin,
      dest,
      depDate,
      retDate,
      tripType,
      directionLabel,
      surveyDateRange,
      taxAndBaggageNote,
      provider,
      lowestPriceThb: topOffers[0]?.priceThb ?? routeGuide?.avgRoundTripThb ?? null,
      topOffers,
      routeGuide,
    };
  } catch {
    return {
      origin,
      dest,
      depDate,
      retDate,
      tripType,
      directionLabel,
      surveyDateRange,
      taxAndBaggageNote,
      provider: "demo",
      lowestPriceThb: routeGuide?.avgRoundTripThb ?? null,
      topOffers: [],
      routeGuide,
    };
  }
}
