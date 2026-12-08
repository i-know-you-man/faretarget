import type { Metadata } from "next";
import type { BlogPost } from "./blog-types";
import type { SeoRouteGuide } from "./seo-routes";

export type BlogLang = "th" | "en";

export function getBlogIndexPath(lang: BlogLang): string {
  return lang === "en" ? "/en/blog" : "/blog";
}

export function getBlogPostPath(lang: BlogLang, slug: string): string {
  return lang === "en" ? `/en/blog/${slug}` : `/blog/${slug}`;
}

export function getFlightGuidePath(lang: BlogLang, slug: string): string {
  return lang === "en" ? `/en/flights/${slug}` : `/flights/${slug}`;
}

export function getHomeScanPath(lang: BlogLang, origin?: string, dest?: string): string {
  const qs = new URLSearchParams();
  if (origin) qs.set("origin", origin);
  if (dest) qs.set("dest", dest);
  if (lang === "en") qs.set("lang", "en");
  if (origin || dest) qs.set("auto", "1");
  const str = qs.toString();
  return str ? `/?${str}` : "/";
}

export const BLOG_CATEGORIES: Array<{
  id: string;
  labelTh: string;
  labelEn: string;
}> = [
  { id: "all", labelTh: "ทั้งหมด", labelEn: "All" },
  { id: "airport-compare", labelTh: "เทียบสนามบิน", labelEn: "Airport Guides" },
  { id: "deals-tips", labelTh: "ทริคจองตั๋วถูก", labelEn: "Fare Hacks" },
  { id: "guides", labelTh: "คู่มือเดินทาง", labelEn: "Travel Guides" },
  { id: "news", labelTh: "ข่าว & โปรโมชัน", labelEn: "News & Policy" },
];

export function getCategoryLabel(cat: string, lang: BlogLang): string {
  const found = BLOG_CATEGORIES.find((c) => c.id === cat);
  if (!found) return cat;
  return lang === "en" ? found.labelEn : found.labelTh;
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
} as const;

export function buildBlogIndexMetadata(
  lang: BlogLang,
  hasAlternatePosts: boolean
): Metadata {
  const canonical = getBlogIndexPath(lang);
  const title =
    lang === "en"
      ? "Travel Guides, Entry Policies & Flight Fare Hacks | FareTarget"
      : "บทความท่องเที่ยวและเทคนิคจองตั๋วเครื่องบิน | FareTarget";
  const description =
    lang === "en"
      ? "Multi-airport guides, Thailand TDAC & Asia entry policy updates, and ±3 day flight fare comparison strategies by FareTarget."
      : "คู่มือเปรียบเทียบสนามบิน นโยบายเข้าเมือง เทคนิคสแกนหาวันตั๋วเครื่องบินถูกที่สุด ±3 วัน และการวางแผนเดินทางจาก FareTarget";

  return {
    title,
    description,
    alternates: hasAlternatePosts
      ? {
          canonical,
          languages: {
            th: "/blog",
            en: "/en/blog",
            "x-default": "/blog",
          },
        }
      : {
          canonical,
        },
    openGraph: {
      title,
      description,
      type: "website",
      locale: lang === "en" ? "en_US" : "th_TH",
      url: canonical,
    },
  };
}

export function buildBlogPostMetadata(
  post: BlogPost,
  alternatePost: BlogPost | null
): Metadata {
  const lang: BlogLang = post.lang === "en" ? "en" : "th";
  const canonical = getBlogPostPath(lang, post.slug);
  const seoTitle = (post.meta_title || "").trim() || post.h1;
  const seoDescription = (post.meta_description || "").trim() || post.excerpt;
  const ogTitle = (post.og_title || "").trim() || seoTitle;
  const ogDescription = (post.og_description || "").trim() || seoDescription;

  const languages: Record<string, string> = alternatePost
    ? (() => {
        const thPath =
          lang === "th" ? canonical : getBlogPostPath("th", alternatePost.slug);
        const enPath =
          lang === "en" ? canonical : getBlogPostPath("en", alternatePost.slug);
        return {
          th: thPath,
          en: enPath,
          "x-default": thPath,
        };
      })()
    : {
        [lang]: canonical,
        "x-default": canonical,
      };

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
      locale: lang === "en" ? "en_US" : "th_TH",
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
  const title = lang === "en" ? guide.titleEn : guide.titleTh;
  const description = lang === "en" ? guide.subtitleEn : guide.subtitleTh;

  return {
    title,
    description,
    alternates: {
      canonical,
      languages: {
        th: thPath,
        en: enPath,
        "x-default": thPath,
      },
    },
    openGraph: {
      title,
      description,
      type: "article",
      locale: lang === "en" ? "en_US" : "th_TH",
      url: canonical,
    },
  };
}
