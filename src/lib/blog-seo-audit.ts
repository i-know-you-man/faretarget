import type { BlogFaqItem, BlogPost, BlogSeoAudit } from "./blog-types";

export function sanitizeSlugClient(raw: string): string {
  return (raw || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 96);
}

export function extractInlineImageStats(markdown: string): {
  inlineImageCount: number;
  missingInlineAltCount: number;
} {
  const imgRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
  let inlineImageCount = 0;
  let missingInlineAltCount = 0;
  let match: RegExpExecArray | null;
  while ((match = imgRegex.exec(markdown || "")) !== null) {
    inlineImageCount += 1;
    if (!match[1] || !match[1].trim()) {
      missingInlineAltCount += 1;
    }
  }
  return { inlineImageCount, missingInlineAltCount };
}

export function countWordsWithSegmenter(markdown: string, lang: "th" | "en" | "de" = "th"): number {
  const plain = (markdown || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\[(?:ad|scan|youtube|infographic)[^\]]*\]/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#>*`|~_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!plain) return 0;

  try {
    const Seg = (
      Intl as unknown as {
        Segmenter?: new (
          locale: string,
          opts: { granularity: "word" }
        ) => { segment: (input: string) => Iterable<{ isWordLike?: boolean }> };
      }
    ).Segmenter;
    if (Seg) {
      const segmenter = new Seg(lang === "en" ? "en" : lang === "de" ? "de" : "th", { granularity: "word" });
      let count = 0;
      for (const seg of segmenter.segment(plain)) {
        if (seg.isWordLike) count += 1;
      }
      return count;
    }
  } catch {
    // Fallback below if Intl.Segmenter unavailable
  }

  const thaiChars = (plain.match(/[\u0E00-\u0E7F]/g) || []).length;
  const nonThaiWords = plain
    .replace(/[\u0E00-\u0E7F]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.round(thaiChars / 3.5 + nonThaiWords);
}

export function extractInternalLinkCount(markdown: string): number {
  const linkRe = /(?<!!)\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let count = 0;
  let match: RegExpExecArray | null;
  while ((match = linkRe.exec(markdown || "")) !== null) {
    const href = (match[2] || "").trim();
    if (
      (href.startsWith("/") && !href.startsWith("//")) ||
      /^https?:\/\/(?:www\.)?faretarget\.com(?:\/|$)/i.test(href)
    ) {
      count += 1;
    }
  }
  return count;
}

export function checkH3HierarchyOk(markdown: string): boolean {
  const lines = (markdown || "").split(/\r?\n/);
  let seenH2 = false;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^##\s+/.test(line)) {
      seenH2 = true;
    } else if (/^###\s+/.test(line) && !seenH2) {
      return false;
    }
  }
  return true;
}

export function extractAllFaqItems(post: Partial<BlogPost>): BlogFaqItem[] {
  const merged: BlogFaqItem[] = [];
  const seen = new Set<string>();

  const pushFaq = (q: string, a: string) => {
    const question = (q || "").trim();
    const answer = (a || "").trim();
    if (!question || !answer) return;
    const key = question.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    merged.push({ question, answer });
  };

  if (Array.isArray(post.faqs_json)) {
    for (const item of post.faqs_json) {
      if (item) pushFaq(item.question, item.answer);
    }
  }

  const md = post.content_markdown || "";

  // Extract <details><summary>Question</summary>Answer</details>
  const detailsRe = /<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi;
  let dm: RegExpExecArray | null;
  while ((dm = detailsRe.exec(md)) !== null) {
    const q = dm[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const a = dm[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    pushFaq(q, a);
  }

  // Extract ### Question subsections inside ## FAQ / คำถามที่พบบ่อย
  const lines = md.split(/\r?\n/);
  let inFaqSection = false;
  let currentQ = "";
  let currentABuf: string[] = [];

  const flushCurrent = () => {
    if (currentQ && currentABuf.length > 0) {
      pushFaq(currentQ, currentABuf.join(" ").replace(/\s+/g, " ").trim());
    }
    currentQ = "";
    currentABuf = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^##\s+/.test(line)) {
      flushCurrent();
      inFaqSection = /(?:faq|คำถามที่พบบ่อย|คำถามยอดฮิต|ถาม-ตอบ)/i.test(line);
      continue;
    }
    if (!inFaqSection) continue;
    if (/^###\s+/.test(line)) {
      flushCurrent();
      currentQ = line.replace(/^###\s+/, "").trim();
    } else if (currentQ && line && !line.startsWith("[")) {
      currentABuf.push(line.replace(/^[-*]\s+/, ""));
    }
  }
  flushCurrent();

  return merged;
}

export function auditBlogPostSeo(post: Partial<BlogPost>): BlogSeoAudit {
  const lang = post.lang === "en" ? "en" : post.lang === "de" ? "de" : "th";
  const h1 = (post.h1 || "").trim();
  const slug = sanitizeSlugClient(post.slug || "");
  const metaTitle = (post.meta_title || "").trim();
  const metaDesc = (post.meta_description || "").trim();
  const ogTitle = (post.og_title || "").trim();
  const ogDesc = (post.og_description || "").trim();
  const markdown = post.content_markdown || "";
  const coverUrl = (post.cover_image_url || "").trim();
  const coverAlt = (post.cover_image_alt || "").trim();
  const tags = Array.isArray(post.tags) ? post.tags.filter((t) => String(t).trim()) : [];
  const refs = Array.isArray(post.references_json)
    ? post.references_json.filter((r) => r && String(r.url || "").trim())
    : [];

  const h1InBodyCount = (markdown.match(/^#\s+.+$/gm) || []).length;
  const h2Matches = markdown.match(/^##\s+.+$/gm) || [];
  const h2Count = h2Matches.length;
  const h3HierarchyOk = checkH3HierarchyOk(markdown);
  const { inlineImageCount, missingInlineAltCount } = extractInlineImageStats(markdown);
  const wordCount = countWordsWithSegmenter(markdown, lang);
  const internalLinkCount = extractInternalLinkCount(markdown);
  const faqCount = extractAllFaqItems(post).length;

  const hasH1 = h1.length >= 8;
  const h1CountValid = hasH1 && h1InBodyCount === 0;
  const hasSlug = slug.length >= 3;
  const metaTitleLength = metaTitle.length;
  const metaTitleMax = lang === "th" ? 65 : 60;
  const hasMetaTitle = metaTitleLength >= 10;
  const metaTitleOk = metaTitleLength >= 50 && metaTitleLength <= metaTitleMax;

  const metaDescriptionLength = metaDesc.length;
  const metaDescriptionOk = metaDescriptionLength >= 140 && metaDescriptionLength <= 160;

  const ogTitleLength = ogTitle.length;
  const ogTitleOk = ogTitleLength >= 60 && ogTitleLength <= 90;

  const ogDescriptionLength = ogDesc.length;
  const ogDescriptionOk = ogDescriptionLength >= 100 && ogDescriptionLength <= 200;

  const wordCountOk = wordCount >= 800;
  const hasMinH2 = h2Count >= 3;
  const h2RangeOk = h2Count >= 3 && h2Count <= 8;
  const hasCoverImage = coverUrl.length > 0;
  const hasCoverAlt = !hasCoverImage || coverAlt.length >= 5;
  const internalLinksOk = internalLinkCount >= 2;
  const faqsOk = faqCount >= 2;
  const hasTags = tags.length >= 1;
  const hasReferences = refs.length >= 1;
  const canonicalSchemaOk = hasSlug && hasTags && hasReferences;

  const errors: string[] = [];
  const warnings: string[] = [];

  if (!hasSlug) errors.push("ต้องระบุ URL Slug ภาษาอังกฤษอย่างน้อย 3 ตัวอักษร (a-z, 0-9, -)");
  if (!hasH1) errors.push("ต้องระบุหัวข้อหลัก (H1) อย่างน้อย 8 ตัวอักษร");
  if (h1InBodyCount > 0) errors.push("พบ # H1 ซ้ำในเนื้อหา Markdown (ใช้ได้เฉพาะ ## H2 และ ### H3)");
  if (markdown.trim().length < 80) errors.push("เนื้อหาบทความสั้นเกินไป (ควรอย่างน้อย 80 ตัวอักษร)");
  if (hasCoverImage && coverAlt.length < 3) {
    errors.push("รูปภาพปกต้องระบุ Alt Text สำหรับ SEO");
  }
  if (missingInlineAltCount > 0) {
    errors.push(`พบรูปภาพในเนื้อหา ${missingInlineAltCount} รูปที่ยังไม่มี Alt Text (![alt](url))`);
  }

  if (!metaTitleOk) {
    warnings.push(`SEO Title ยาว ${metaTitleLength} ตัวอักษร (แนะนำ 50–${metaTitleMax})`);
  }
  if (!metaDescriptionOk) {
    warnings.push(`Meta Description ยาว ${metaDescriptionLength} ตัวอักษร (แนะนำ 140–160)`);
  }
  if (!ogTitleOk) {
    warnings.push(`OG Title (Social) ยาว ${ogTitleLength} ตัวอักษร (แนะนำ 60–90)`);
  }
  if (!ogDescriptionOk) {
    warnings.push(`OG Description (Social) ยาว ${ogDescriptionLength} ตัวอักษร (แนะนำ 100–200)`);
  }
  if (!wordCountOk) {
    warnings.push(`จำนวนคำปัจจุบัน ~${wordCount} คำ (เกณฑ์ 2026 แนะนำ >= 800 คำ)`);
  }
  if (!h2RangeOk) {
    warnings.push(`ควรมีหัวข้อย่อย H2 ระหว่าง 3–8 หัวข้อ (ปัจจุบัน ${h2Count})`);
  }
  if (!h3HierarchyOk) {
    warnings.push("พบ ### H3 วางก่อน ## H2 แรก (ต้องวาง H3 อยู่ภายใต้ H2 เท่านั้น)");
  }
  if (!internalLinksOk) {
    warnings.push(`ควรมี Internal Links (/...) อย่างน้อย 2 ลิงก์ (ปัจจุบัน ${internalLinkCount})`);
  }
  if (!faqsOk) {
    warnings.push(`ควรมี FAQ อย่างน้อย 2 ข้อสำหรับ FAQ Schema (ปัจจุบัน ${faqCount})`);
  }
  if (!hasCoverImage) warnings.push("แนะนำเพิ่มรูปภาพปก (1200×630) เพื่อใช้เวลาแชร์เข้า LINE / Facebook");
  if (!hasTags) warnings.push("ควรใส่ Tags อย่างน้อย 1 รายการเพื่อช่วย Internal Linking");
  if (!hasReferences) warnings.push("ควรระบุแหล่งอ้างอิง (References) เพื่อเสริมความน่าเชื่อถือ E-E-A-T");

  return {
    hasH1,
    h1CountValid,
    hasSlug,
    hasMetaTitle,
    metaTitleLength,
    metaTitleOk,
    metaDescriptionLength,
    metaDescriptionOk,
    ogTitleLength,
    ogTitleOk,
    ogDescriptionLength,
    ogDescriptionOk,
    wordCount,
    wordCountOk,
    h2Count,
    hasMinH2,
    h2RangeOk,
    h3HierarchyOk,
    hasCoverImage,
    hasCoverAlt,
    inlineImageCount,
    missingInlineAltCount,
    internalLinkCount,
    internalLinksOk,
    faqCount,
    faqsOk,
    hasTags,
    hasReferences,
    canonicalSchemaOk,
    canPublish: errors.length === 0,
    errors,
    warnings,
  };
}
