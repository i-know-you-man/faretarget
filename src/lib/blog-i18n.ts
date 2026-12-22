import type { Metadata } from "next";
import type { BlogLangCode, BlogPost } from "./blog-types";
import { getLocalizedRouteSubtitle, getLocalizedRouteTitle, type SeoRouteGuide } from "./seo-routes";

export type BlogLang = BlogLangCode;

export function getBlogIndexPath(lang: BlogLang): string {
  if (lang === "en") return "/en/blog";
  if (lang === "de") return "/de/blog";
  return "/blog";
}

export function getBlogPostPath(lang: BlogLang, slug: string): string {
  if (lang === "en") return `/en/blog/${slug}`;
  if (lang === "de") return `/de/blog/${slug}`;
  return `/blog/${slug}`;
}

export function getFlightGuidePath(lang: BlogLang, slug: string): string {
  if (lang === "en") return `/en/flights/${slug}`;
  if (lang === "de") return `/de/flights/${slug}`;
  return `/flights/${slug}`;
}

export function getHomeScanPath(
  lang: BlogLang,
  origin?: string,
  dest?: string,
  utm?: { source?: string; medium?: string; campaign?: string },
  tripOptions?: { tripType?: "one_way" | "round_trip"; returnDate?: string }
): string {
  const qs = new URLSearchParams();
  if (origin) qs.set("origin", origin);
  if (dest) qs.set("dest", dest);
  if (tripOptions?.tripType === "round_trip") {
    qs.set("trip", "round_trip");
    if (tripOptions.returnDate && /^\d{4}-\d{2}-\d{2}$/.test(tripOptions.returnDate)) {
      qs.set("ret", tripOptions.returnDate);
    }
  }
  if (lang === "en") qs.set("lang", "en");
  if (origin || dest) qs.set("auto", "1");
  if (utm?.source) qs.set("utm_source", utm.source);
  if (utm?.medium) qs.set("utm_medium", utm.medium);
  if (utm?.campaign) qs.set("utm_campaign", utm.campaign);
  const str = qs.toString();
  const basePath = lang === "de" ? "/de" : "/";
  return str ? `${basePath}?${str}` : basePath;
}

const FLIGHT_CODE_LABELS: Record<string, { th: string; en: string; de: string }> = {
  "BKK,DMK": { th: "กรุงเทพฯ (BKK, DMK)", en: "Bangkok (BKK, DMK)", de: "Bangkok (BKK, DMK)" },
  BKK: { th: "กรุงเทพฯ (BKK)", en: "Bangkok (BKK)", de: "Bangkok (BKK)" },
  HKT: { th: "ภูเก็ต (HKT)", en: "Phuket (HKT)", de: "Phuket (HKT)" },
  FRA: { th: "แฟรงก์เฟิร์ต (FRA)", en: "Frankfurt (FRA)", de: "Frankfurt (FRA)" },
  MUC: { th: "มิวนิก (MUC)", en: "Munich (MUC)", de: "München (MUC)" },
  ZRH: { th: "ซูริก (ZRH)", en: "Zurich (ZRH)", de: "Zürich (ZRH)" },
  VIE: { th: "เวียนนา (VIE)", en: "Vienna (VIE)", de: "Wien (VIE)" },
  COUNTRY_JP: { th: "ญี่ปุ่น (ทุกสนามบิน)", en: "Japan (All Airports)", de: "Japan (Alle Flughäfen)" },
  METRO_TYO: { th: "โตเกียว (NRT, HND)", en: "Tokyo (NRT, HND)", de: "Tokio (NRT, HND)" },
  METRO_OSA: { th: "โอซาก้า (KIX, ITM)", en: "Osaka (KIX, ITM)", de: "Osaka (KIX, ITM)" },
  COUNTRY_KR: { th: "เกาหลีใต้ (ICN, PUS)", en: "South Korea (ICN, PUS)", de: "Südkorea (ICN, PUS)" },
  COUNTRY_TW: { th: "ไต้หวัน (TPE, KHH)", en: "Taiwan (TPE, KHH)", de: "Taiwan (TPE, KHH)" },
  COUNTRY_VN: { th: "เวียดนาม (ทุกสนามบิน)", en: "Vietnam (All Airports)", de: "Vietnam (Alle Flughäfen)" },
  COUNTRY_TH: { th: "ไทย (ทุกสนามบิน)", en: "Thailand (All Airports)", de: "Thailand (Alle Flughäfen)" },
  COUNTRY_FR: { th: "ฝรั่งเศส (CDG, ORY)", en: "France (CDG, ORY)", de: "Frankreich (CDG, ORY)" },
  COUNTRY_SG: { th: "สิงคโปร์ (SIN)", en: "Singapore (SIN)", de: "Singapur (SIN)" },
  COUNTRY_HK: { th: "ฮ่องกง (HKG)", en: "Hong Kong (HKG)", de: "Hongkong (HKG)" },
  COUNTRY_DE: { th: "เยอรมนี (ทุกสนามบิน)", en: "Germany (All Airports)", de: "Deutschland (Alle Flughäfen)" },
  COUNTRY_CH: { th: "สวิตเซอร์แลนด์ (ZRH, GVA, BSL)", en: "Switzerland (ZRH, GVA, BSL)", de: "Schweiz (ZRH, GVA, BSL)" },
  COUNTRY_AT: { th: "ออสเตรีย (ทุกสนามบิน)", en: "Austria (All Airports)", de: "Österreich (Alle Flughäfen)" },
};

export function formatFlightCodeLabel(code: string, lang: BlogLang): string {
  const clean = (code || "").trim().toUpperCase();
  const compact = clean.replace(/\s+/g, "");
  const hit = FLIGHT_CODE_LABELS[compact] || FLIGHT_CODE_LABELS[clean];
  if (hit) return hit[lang];
  return clean;
}

export const BLOG_CATEGORIES: Array<{
  id: string;
  labelTh: string;
  labelEn: string;
  labelDe: string;
}> = [
  { id: "all", labelTh: "ทั้งหมด", labelEn: "All", labelDe: "Alle" },
  { id: "airport-compare", labelTh: "เทียบสนามบิน", labelEn: "Airport Guides", labelDe: "Flughafen-Vergleich" },
  { id: "deals-tips", labelTh: "ทริคจองตั๋วถูก", labelEn: "Fare Hacks", labelDe: "Flug-Tipps" },
  { id: "guides", labelTh: "คู่มือเดินทาง", labelEn: "Travel Guides", labelDe: "Reiseführer" },
  { id: "news", labelTh: "ข่าว & โปรโมชัน", labelEn: "News & Policy", labelDe: "News & Einreise" },
];

export function getCategoryLabel(cat: string, lang: BlogLang): string {
  const found = BLOG_CATEGORIES.find((c) => c.id === cat);
  if (!found) return cat;
  if (lang === "de") return found.labelDe;
  if (lang === "en") return found.labelEn;
  return found.labelTh;
}

export const BLOG_COPY = {
  th: {
    brandTagline: "ค้นหาตั๋วหลายเมือง • สแกนวันถูกสุด",
    homeScanCta: "ไปหน้าสแกนราคาตั๋ว",
    scanShortCta: "สแกนราคาตั๋ว",
    allPostsBtn: "บทความทั้งหมด",
    indexH1: "คู่มือเดินทาง & เทคนิคสแกนตั๋วถูกจาก FareTarget",
    indexSub:
      "รวมบทความเทียบสนามบิน นโยบายเข้าเมือง ข่าวการบิน และกลยุทธ์จองตั๋วให้คุ้มที่สุดสำหรับนักเดินทาง",
    tagFilterLabel: "แท็ก:",
    clearTagFilter: "ล้างตัวกรอง ✕",
    emptyStateTitle: "ยังไม่มีบทความในหมวดหมู่หรือแท็กที่เลือก",
    emptyStateReset: "ดูบทความทั้งหมด ➔",
    readMinutesPrefix: "อ่าน ~",
    readMinutesSuffix: "นาที",
    readFullPost: "อ่านบทความเต็ม",
    readMoreShort: "อ่านต่อ ➔",
    breadcrumbHome: "หน้าแรก",
    breadcrumbBlog: "บทความ",
    notFoundTitle: "ไม่พบบทความ | FareTarget",
    tocTitle: "📌 สารบัญหัวข้อในบทความ",
    ctaEyebrow: "ลองเทียบราคาจริงด้วย FareTarget Multi-City Radar",
    ctaButton: "เปิดเรดาร์สแกนราคา",
    faqHeading: "คำถามที่พบบ่อย (FAQ)",
    referencesHeading: "📚 แหล่งข้อมูลอ้างอิง (References)",
    relatedHeading: "บทความแนะนำอื่นๆ บน FareTarget",
    switchLangLabel: "English (EN)",
    switchToOtherTooltip: "สลับเป็นเวอร์ชันภาษาอังกฤษ",
    publishedLabel: "เผยแพร่",
    readingPrefix: "อ่านประมาณ",
    readingUnit: "นาที",
  },
  en: {
    brandTagline: "Multi-City Flight Radar • Smart Date Scan",
    homeScanCta: "Open Flight Radar",
    scanShortCta: "Scan Fares",
    allPostsBtn: "All Articles",
    indexH1: "Travel Intelligence, Aviation News & Fare Guides",
    indexSub:
      "Airport comparisons, Thailand & Asia entry policy updates, and multi-city flight booking strategies from FareTarget.",
    tagFilterLabel: "Tag:",
    clearTagFilter: "Clear filter ✕",
    emptyStateTitle: "No published articles in this category or tag yet.",
    emptyStateReset: "View all articles ➔",
    readMinutesPrefix: "~",
    readMinutesSuffix: "min read",
    readFullPost: "Read full guide",
    readMoreShort: "Read more ➔",
    breadcrumbHome: "Home",
    breadcrumbBlog: "Blog",
    notFoundTitle: "Article Not Found | FareTarget",
    tocTitle: "📌 Table of Contents",
    ctaEyebrow: "Compare Live Multi-Airport Fares on FareTarget",
    ctaButton: "Launch Fare Scanner",
    faqHeading: "Frequently Asked Questions (FAQ)",
    referencesHeading: "📚 Official Sources & References",
    relatedHeading: "More Guides on FareTarget",
    switchLangLabel: "ภาษาไทย (TH)",
    switchToOtherTooltip: "Switch to Thai version",
    publishedLabel: "Published",
    readingPrefix: "~",
    readingUnit: "min read",
  },
  de: {
    brandTagline: "Multi-Airport Flugsuche • Preis-Radar",
    homeScanCta: "Zum Flugpreis-Radar",
    scanShortCta: "Flüge scannen",
    allPostsBtn: "Alle Artikel",
    indexH1: "Reise-Strategien, Einreise-Regeln & Flug-Ratgeber",
    indexSub:
      "Flughafen-Vergleiche ab DACH, aktuelle Thailand- & Asien-Einreisehinweise sowie clevere Spartipps für Langstreckenflüge von FareTarget.",
    tagFilterLabel: "Thema:",
    clearTagFilter: "Filter zurücksetzen ✕",
    emptyStateTitle: "In dieser Kategorie sind noch keine deutschsprachigen Artikel veröffentlicht.",
    emptyStateReset: "Alle Artikel ansehen ➔",
    readMinutesPrefix: "~",
    readMinutesSuffix: "Min. Lesezeit",
    readFullPost: "Ratgeber lesen",
    readMoreShort: "Weiterlesen ➔",
    breadcrumbHome: "Startseite",
    breadcrumbBlog: "Blog",
    notFoundTitle: "Artikel nicht gefunden | FareTarget",
    tocTitle: "Inhaltsverzeichnis",
    ctaEyebrow: "Live-Tarife mehrerer Abflughäfen direkt vergleichen",
    ctaButton: "Flug-Radar starten",
    faqHeading: "Häufig gestellte Fragen (FAQ)",
    referencesHeading: "Offizielle Quellen & Nachweise",
    relatedHeading: "Weitere Ratgeber auf FareTarget",
    switchLangLabel: "English (EN)",
    switchToOtherTooltip: "Sprachversion wechseln",
    publishedLabel: "Veröffentlicht",
    readingPrefix: "~",
    readingUnit: "Min. Lesezeit",
  },
} as const;

export function buildBlogIndexMetadata(
  lang: BlogLang,
  hasAlternates: boolean | { th?: boolean; en?: boolean; de?: boolean }
): Metadata {
  const canonical = getBlogIndexPath(lang);
  const title =
    lang === "de"
      ? "Flug-Tipps, Thailand-Einreise & Reise-Ratgeber | FareTarget"
      : lang === "en"
        ? "Travel Guides, Entry Policies & Flight Fare Hacks | FareTarget"
        : "บทความท่องเที่ยวและเทคนิคจองตั๋วเครื่องบิน | FareTarget";
  const description =
    lang === "de"
      ? "Flughafen-Vergleiche für DACH → Asien, aktuelle Thailand-TDAC-Hinweise und ±3-Tage-Strategien für günstige Langstreckenflüge."
      : lang === "en"
        ? "Multi-airport guides, Thailand TDAC & Asia entry policy updates, and ±3 day flight fare comparison strategies by FareTarget."
        : "คู่มือเปรียบเทียบสนามบิน นโยบายเข้าเมือง เทคนิคสแกนหาวันตั๋วเครื่องบินถูกที่สุด ±3 วัน และการวางแผนเดินทางจาก FareTarget";

  const languages: Record<string, string> = {};
  if (typeof hasAlternates === "boolean") {
    if (hasAlternates) {
      languages.th = "/blog";
      languages.en = "/en/blog";
      languages.de = "/de/blog";
      languages["x-default"] = "/blog";
    }
  } else {
    if (hasAlternates.th || lang === "th") languages.th = "/blog";
    if (hasAlternates.en || lang === "en") languages.en = "/en/blog";
    if (hasAlternates.de || lang === "de") languages.de = "/de/blog";
    languages["x-default"] = languages.th || canonical;
  }

  return {
    title,
    description,
    alternates: Object.keys(languages).length > 1 ? { canonical, languages } : { canonical },
    openGraph: {
      title,
      description,
      type: "website",
      locale: lang === "de" ? "de_DE" : lang === "en" ? "en_US" : "th_TH",
      url: canonical,
    },
  };
}

export function buildBlogPostMetadata(
  post: BlogPost,
  alternates: BlogPost | Partial<Record<BlogLangCode, BlogPost>> | null
): Metadata {
  const lang: BlogLang = post.lang;
  const canonical = getBlogPostPath(lang, post.slug);
  const seoTitle = (post.meta_title || "").trim() || post.h1;
  const seoDescription = (post.meta_description || "").trim() || post.excerpt;
  const ogTitle = (post.og_title || "").trim() || seoTitle;
  const ogDescription = (post.og_description || "").trim() || seoDescription;

  const altMap: Partial<Record<BlogLangCode, BlogPost>> = {};
  if (alternates) {
    if ("slug" in alternates) {
      altMap[alternates.lang] = alternates;
    } else {
      Object.assign(altMap, alternates);
    }
  }

  const languages: Record<string, string> = {
    [lang]: canonical,
  };
  if (altMap.th) languages.th = getBlogPostPath("th", altMap.th.slug);
  if (altMap.en) languages.en = getBlogPostPath("en", altMap.en.slug);
  if (altMap.de) languages.de = getBlogPostPath("de", altMap.de.slug);
  languages["x-default"] = languages.th || canonical;

  return {
    title: seoTitle,
    description: seoDescription,
    alternates: {
      canonical,
      languages,
    },
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      siteName: "FareTarget",
      type: "article",
      locale: lang === "de" ? "de_DE" : lang === "en" ? "en_US" : "th_TH",
      url: canonical,
      publishedTime: post.published_at || post.created_at,
      modifiedTime: post.updated_at,
      images: post.cover_image_url
        ? [
            {
              url: post.cover_image_url,
              width: 1200,
              height: 630,
              alt: post.cover_image_alt || post.h1,
            },
          ]
        : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDescription,
      images: post.cover_image_url ? [post.cover_image_url] : undefined,
    },
  };
}

export function buildFlightGuideMetadata(
  guide: SeoRouteGuide,
  lang: BlogLang
): Metadata {
  const canonical = getFlightGuidePath(lang, guide.slug);
  const thPath = getFlightGuidePath("th", guide.slug);
  const enPath = getFlightGuidePath("en", guide.slug);
  const dePath = getFlightGuidePath("de", guide.slug);
  const title = getLocalizedRouteTitle(guide, lang);
  const description = getLocalizedRouteSubtitle(guide, lang);

  return {
    title,
    description,
    alternates: {
      canonical,
      languages: {
        th: thPath,
        en: enPath,
        de: dePath,
        "x-default": thPath,
      },
    },
    openGraph: {
      title,
      description,
      type: "article",
      locale: lang === "de" ? "de_DE" : lang === "en" ? "en_US" : "th_TH",
      url: canonical,
    },
  };
}
