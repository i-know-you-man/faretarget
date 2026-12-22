import { normalizeHtmlTableFragments } from "./blog-markdown";

export interface ParsedImageSlotSpec {
  slot: string; // e.g., "1", "2", "COVER"
  rawBlock: string;
  filename: string;
  placement: string;
  alt: string;
  caption: string;
  prompt: string;
  stockKeyword: string;
}

export interface SheetQueueItem {
  row: number;
  id?: string;
  topic?: string;
  lang?: string;
  status?: string;
  article_html?: string;
  seo_meta_raw?: string;
  seo_meta_parsed?: {
    slug?: string;
    seo_title?: string;
    meta_title?: string;
    meta_description?: string;
    focus_keywords?: string | string[];
    keywords?: string | string[];
    excerpt?: string;
    category?: string;
    cta_origin?: string;
    cta_dest?: string;
    cta_label?: string;
  };
  image_specs_raw?: string;
}

function escapeHtmlAttr(val: string): string {
  return (val || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cleanLineVal(raw: string): string {
  return (raw || "")
    .replace(/^[\s\-•*:]+/, "")
    .replace(/^["'`]+|["'`]+$/g, "")
    .trim();
}

function extractFieldFromBlock(block: string, labelPatterns: RegExp[]): string {
  const lines = block.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    for (const re of labelPatterns) {
      const m = re.exec(line);
      if (m) {
        const inline = cleanLineVal(m[1] || "");
        if (inline) return inline;
        // Look at next non-empty line if value is wrapped
        for (let j = i + 1; j < lines.length; j++) {
          const next = lines[j].trim();
          if (!next) continue;
          if (/^(\d+[\).\]]|ชื่อไฟล์|filename|ตำแหน่ง|placement|alt|caption|คำบรรยาย|prompt|stock|keyword)/i.test(next)) {
            break;
          }
          return cleanLineVal(next);
        }
      }
    }
  }
  return "";
}

/**
 * Parses flexible Thai/English image specifications from Google Sheets `Image_Specs`.
 * Supports BOTH:
 *   - Numbered slots ("Slot 1", "ภาพที่ 1", "IMAGE_SLOT_1")
 *   - Repeated numbered-field blocks ("1) ชื่อไฟล์ SEO (.webp): ... 2) ตำแหน่งวาง: ... (IMAGE_SLOT_1) 3) Alt Text ไทย: ...")
 */
export function parseImageSpecsRaw(raw?: string): ParsedImageSlotSpec[] {
  const text = (raw || "").replace(/\r\n/g, "\n").trim();
  if (!text) return [];

  // Prefer splitting on explicit slot boundaries (IMAGE_SLOT_X headers, blank-line-separated blocks, or repeated "1) ชื่อไฟล์")
  let chunks: string[] = [];
  if (/^\s*1\)\s*ชื่อไฟล์/m.test(text)) {
    chunks = text
      .split(/(?=^\s*1\)\s*ชื่อไฟล์)/gm)
      .map((c) => c.trim())
      .filter(Boolean);
  } else if (/^\s*(?:---|===)\s*$/m.test(text)) {
    chunks = text
      .split(/^\s*(?:---|===)\s*$/gm)
      .map((c) => c.trim())
      .filter(Boolean);
  } else if (/^\s*(?:IMAGE_SLOT_[A-Za-z0-9_-]+|(?:Slot|ภาพที่|รูปที่)\s*\d+)/im.test(text)) {
    chunks = text
      .split(/(?=^\s*(?:IMAGE_SLOT_[A-Za-z0-9_-]+|(?:Slot|ภาพที่|รูปที่)\s*\d+))/gim)
      .map((c) => c.trim())
      .filter(Boolean);
  } else {
    chunks = text
      .split(/\n{2,}/)
      .map((c) => c.trim())
      .filter(Boolean);
  }

  if (chunks.length === 0) chunks = [text];
  const slots: ParsedImageSlotSpec[] = [];

  chunks.forEach((chunk, idx) => {
    const filename = extractFieldFromBlock(chunk, [
      /(?:ชื่อไฟล์\s*SEO\s*(?:\(\.?webp\))?|ชื่อไฟล์|filename|file\s*name|seo\s*file)\s*[:：-]\s*(.*)$/i,
      /\b([a-z0-9][a-z0-9_-]*\.webp)\b/i,
    ]);
    const placement = extractFieldFromBlock(chunk, [
      /(?:ตำแหน่งวาง|ตำแหน่ง|placement|position)\s*[:：-]\s*(.*)$/i,
    ]);
    const alt = extractFieldFromBlock(chunk, [
      /(?:alt\s*text\s*(?:ไทย|\(th\))?|ข้อความ\s*alt|\balt\b)\s*[:：-]\s*(.*)$/i,
    ]);
    const caption = extractFieldFromBlock(chunk, [
      /(?:caption\s*(?:ไทย|\(th\))?|คำบรรยาย(?:ใต้ภาพ)?)\s*[:：-]\s*(.*)$/i,
    ]);
    const prompt = extractFieldFromBlock(chunk, [
      /(?:image\s*prompt\s*(?:อังกฤษ|\(en\))?|ai\s*prompt|prompt\s*(?:อังกฤษ|\(en\))?|\bprompt\b)\s*[:：-]\s*(.*)$/i,
    ]);
    const stockKeyword = extractFieldFromBlock(chunk, [
      /(?:fallback\s*stock\s*keyword\s*(?:อังกฤษ|\(en\))?|stock\s*keyword\s*(?:อังกฤษ|\(en\))?|stock\s*search|stock\s*keyword|fallback\s*keyword)\s*[:：-]\s*(.*)$/i,
    ]);

    const explicitSlotMatch =
      /IMAGE_SLOT_([A-Za-z0-9_-]+)/i.exec(chunk) ||
      /(?:Slot|ภาพที่|รูปที่)\s*(\d+)/i.exec(chunk);
    const slotId = (explicitSlotMatch?.[1] || String(idx + 1))
      .trim()
      .toUpperCase();

    if (filename || alt || caption || prompt || stockKeyword) {
      slots.push({
        slot: slotId,
        rawBlock: chunk,
        filename: filename || `image-slot-${slotId.toLowerCase()}.webp`,
        placement,
        alt,
        caption,
        prompt,
        stockKeyword,
      });
    }
  });

  return slots;
}

export function buildImageSlotPlaceholderHtml(
  slotId: string,
  spec?: ParsedImageSlotSpec,
  commentHint?: string
): string {
  const safeSlot = escapeHtmlAttr(slotId);
  const filename = escapeHtmlAttr(
    spec?.filename || `slot-${slotId.toLowerCase()}.webp`
  );
  const alt = escapeHtmlAttr(spec?.alt || "-");
  const caption = escapeHtmlAttr(spec?.caption || "-");
  const prompt = escapeHtmlAttr(
    spec?.prompt || (commentHint ? commentHint.trim() : "-")
  );
  const stockKeyword = escapeHtmlAttr(spec?.stockKeyword || "-");
  const placementLine = spec?.placement
    ? ` (${escapeHtmlAttr(spec.placement)})`
    : "";

  return `<div data-image-slot="${safeSlot}" class="image-slot-placeholder" style="border:2px dashed #f59e0b;background:#fffbeb;padding:16px;margin:20px 0;border-radius:8px;color:#1f2937;">
<p><strong>IMAGE SLOT ${safeSlot}${placementLine} — <code>${filename}</code></strong></p>
<p><strong>Alt Text (TH):</strong> ${alt}</p>
<p><strong>Caption (TH):</strong> ${caption}</p>
<p><strong>Image Prompt (EN):</strong> ${prompt}</p>
<p><strong>Fallback Stock Keyword (EN):</strong> ${stockKeyword}</p>
<p><em>วางรูปแทนกล่องนี้ แล้วลบกล่องนี้ก่อน Publish</em></p>
</div>`;
}

export function buildSheetSyncSlug(
  id?: string,
  topic?: string,
  parsedSlug?: string
): string {
  const fromSeo = (parsedSlug || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (fromSeo) return fromSeo.slice(0, 96);

  const combined = [id || "", topic || ""]
    .map((s) => s.trim())
    .filter(Boolean)
    .join("-");
  const cleaned = combined
    .toLowerCase()
    .replace(/[^a-z0-9\u0E00-\u0E7F-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (cleaned || `sheet-draft-${Date.now()}`).slice(0, 96);
}

export function parseKeywordsToTags(keywords?: string | string[]): string[] {
  if (Array.isArray(keywords)) {
    return keywords.map((k) => String(k).trim()).filter(Boolean).slice(0, 12);
  }
  if (typeof keywords === "string" && keywords.trim()) {
    return keywords
      .split(/[,;\n]+/)
      .map((k) => k.trim())
      .filter(Boolean)
      .slice(0, 12);
  }
  return [];
}

/**
 * Transforms `Article_HTML` from Google Sheets into clean FareTarget blog HTML:
 * 1. Unwraps outer <article>...</article> if present.
 * 2. Extracts the first <h1>...</h1> as fallback title and strips duplicate <h1> tags from body.
 * 3. Normalizes any escaped/bare HTML tables.
 * 4. Replaces `<!-- IMAGE_SLOT_X ... -->` comments with visible dashed yellow placeholder boxes.
 * 5. Appends any unmatched slots from `image_specs_raw` at the bottom so no specs are lost.
 */
export function transformSheetArticleHtml(
  articleHtml: string,
  imageSpecsRaw?: string,
  fallbackTitle?: string
): {
  title: string;
  bodyHtml: string;
  slots: ParsedImageSlotSpec[];
  matchedSlotIds: string[];
} {
  const slots = parseImageSpecsRaw(imageSpecsRaw);
  const slotMap = new Map<string, ParsedImageSlotSpec>();
  for (const s of slots) {
    slotMap.set(s.slot.toUpperCase(), s);
  }

  let html = (articleHtml || "").replace(/\r\n/g, "\n").trim();

  // Unwrap outer <article ...>...</article> wrapper if present
  const articleWrap = /^<article\b[^>]*>([\s\S]*)<\/article>$/i.exec(html);
  if (articleWrap) {
    html = articleWrap[1].trim();
  }

  // Extract first <h1>...</h1> for title and remove <h1> tags from body so template has only 1 H1
  let extractedTitle = (fallbackTitle || "").trim();
  const h1Match = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  if (h1Match) {
    const h1Text = h1Match[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    if (h1Text) extractedTitle = h1Text;
  }
  html = html.replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi, "").trim();

  // Normalize tables cleanly (prevents bare <thead>/<tbody>/<tr> or double-escaped tags)
  html = normalizeHtmlTableFragments(html);

  const matchedIds = new Set<string>();
  html = html.replace(
    /<!--\s*IMAGE_SLOT_([A-Za-z0-9_-]+)([\s\S]*?)-->/gi,
    (_, rawSlot: string, rawHint: string) => {
      const slotKey = String(rawSlot || "").trim().toUpperCase();
      matchedIds.add(slotKey);
      const spec = slotMap.get(slotKey);
      return `\n${buildImageSlotPlaceholderHtml(slotKey, spec, rawHint)}\n`;
    }
  );

  // Append any extra image specs that were not matched by a comment in Article_HTML
  const unmatched = slots.filter((s) => !matchedIds.has(s.slot.toUpperCase()));
  if (unmatched.length > 0) {
    const appendedBlocks = unmatched.map((s) =>
      buildImageSlotPlaceholderHtml(s.slot, s)
    );
    html = `${html}\n\n${appendedBlocks.join("\n\n")}`;
  }

  return {
    title: extractedTitle || "Untitled Draft",
    bodyHtml: html.trim(),
    slots,
    matchedSlotIds: Array.from(matchedIds),
  };
}
