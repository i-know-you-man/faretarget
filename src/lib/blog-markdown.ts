export type MarkdownBlock =
  | { type: "heading"; level: 2 | 3; id: string; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "blockquote"; text: string }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "image"; alt: string; url: string; caption?: string; missingAlt: boolean }
  | {
      type: "scan";
      origin: string;
      dest: string;
      label: string;
      tripType?: "one_way" | "round_trip";
      returnDate?: string;
    }
  | { type: "youtube"; videoId: string; title: string }
  | { type: "image_slot"; slot: string; lines: string[] }
  | { type: "ad" };

export type InlineToken =
  | { type: "text"; value: string }
  | { type: "bold"; value: string }
  | { type: "code"; value: string }
  | { type: "link"; label: string; href: string };

export interface TocItem {
  id: string;
  text: string;
}

export function isSafeLinkUrl(raw: string): string | null {
  const s = (raw || "").trim();
  if (!s) return null;
  if (s.startsWith("/") && !s.startsWith("//")) return s;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function isSafeMediaUrl(raw: string): string | null {
  return isSafeLinkUrl(raw);
}

export function extractYouTubeId(raw: string): string | null {
  const s = (raw || "").trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = u.pathname.split("/").filter(Boolean)[0] || "";
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      const v = u.searchParams.get("v");
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const segs = u.pathname.split("/").filter(Boolean);
      if ((segs[0] === "shorts" || segs[0] === "embed" || segs[0] === "live") && segs[1]) {
        return /^[a-zA-Z0-9_-]{11}$/.test(segs[1]) ? segs[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function makeHeadingId(text: string, idx: number): string {
  const ascii = text
    .toLowerCase()
    .replace(/[^a-z0-9\u0E00-\u0E7F]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return ascii ? `sec-${idx}-${ascii.slice(0, 40)}` : `sec-${idx}`;
}

function parseShortcodeAttrs(attrStr: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([a-zA-Z0-9_]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrStr)) !== null) {
    attrs[m[1].toLowerCase()] = (m[2] ?? m[3] ?? "").trim();
  }
  return attrs;
}

function buildScanBlock(attrStr: string): Extract<MarkdownBlock, { type: "scan" }> {
  const attrs = parseShortcodeAttrs(attrStr || "");
  const rawTrip = (attrs.trip || attrs.trip_type || attrs.triptype || "").toLowerCase();
  const tripType: "one_way" | "round_trip" =
    rawTrip === "round_trip" || rawTrip === "round-trip" || rawTrip === "roundtrip"
      ? "round_trip"
      : "one_way";
  const rawRet = (attrs.ret || attrs.return_date || attrs.returndate || "").trim();
  const returnDate = /^\d{4}-\d{2}-\d{2}$/.test(rawRet) ? rawRet : undefined;
  return {
    type: "scan",
    origin: attrs.origin || "BKK,DMK",
    dest: attrs.dest || "METRO_TYO",
    label: attrs.label || "สแกนเทียบราคาตั๋วตอนนี้",
    tripType,
    ...(returnDate ? { returnDate } : {}),
  };
}

function pushParagraphWithInlineScans(blocks: MarkdownBlock[], rawText: string) {
  const inlineScanRe = /\[scan\b([^\]]*)\]/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let foundScan = false;

  while ((match = inlineScanRe.exec(rawText)) !== null) {
    foundScan = true;
    const before = rawText.slice(lastIndex, match.index).trim();
    if (before) {
      blocks.push({ type: "paragraph", text: before });
    }
    blocks.push(buildScanBlock(match[1] || ""));
    lastIndex = match.index + match[0].length;
  }

  if (!foundScan) {
    blocks.push({ type: "paragraph", text: rawText });
    return;
  }

  const after = rawText.slice(lastIndex).trim();
  if (after && !/^[\s.,;:!?)]+$/.test(after)) {
    blocks.push({ type: "paragraph", text: after });
  }
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((c) => c.trim());
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|") || !trimmed.includes("-")) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

export function decodeHtmlEntities(input: string): string {
  if (!input) return "";
  let out = input
    .replace(/&amp;/g, "&")
    .replace(/&ndash;/g, "–")
    .replace(/&mdash;/g, "—")
    .replace(/&rsquo;/g, "’")
    .replace(/&lsquo;/g, "‘")
    .replace(/&rdquo;/g, "”")
    .replace(/&ldquo;/g, "“")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
  out = out.replace(/&#(\d+);/g, (_, dec) => {
    const code = Number(dec);
    return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : _;
  });
  out = out.replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
    const code = parseInt(hex, 16);
    return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : _;
  });
  return out;
}

function stripInlineHtmlTags(raw: string): string {
  return (raw || "")
    .replace(/<strong\b[^>]*>([\s\S]*?)<\/strong>/gi, "**$1**")
    .replace(/<b\b[^>]*>([\s\S]*?)<\/b>/gi, "**$1**")
    .replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, "`$1`")
    .replace(
      /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
      (_, href: string, label: string) => {
        const safe = isSafeLinkUrl(href);
        const cleanLbl = label.replace(/<[^>]+>/g, "").trim();
        return safe && cleanLbl ? `[${cleanLbl}](${safe})` : cleanLbl;
      }
    )
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Safely unescapes double-escaped HTML table tags (e.g. &lt;table&gt;, &lt;thead&gt;, &lt;tr&gt;, &lt;td&gt;)
 * and wraps bare <thead>/<tbody>/<tfoot>/<tr> fragments in <table>...</table>.
 */
export function normalizeHtmlTableFragments(input: string): string {
  if (!input) return "";
  let out = input.replace(
    /&lt;(\/?(?:table|thead|tbody|tfoot|tr|th|td|colgroup|col|caption)\b[\s\S]*?)&gt;/gi,
    (_, inner: string) => `<${inner}>`
  );

  // Wrap bare <thead>/<tbody>/<tfoot>/<tr> blocks that are NOT inside a <table>...</table>
  const preserved: string[] = [];
  out = out.replace(/<table\b[^>]*>[\s\S]*?<\/table>/gi, (m) => {
    const idx = preserved.length;
    preserved.push(m);
    return `__TA_TBL_HOLD_${idx}__`;
  });

  if (/<(?:thead|tbody|tfoot|tr)\b/i.test(out)) {
    out = out.replace(
      /(?:<(?:thead|tbody|tfoot)\b[^>]*>[\s\S]*?<\/(?:thead|tbody|tfoot)>|<tr\b[^>]*>[\s\S]*?<\/tr>)(?:\s*(?:<(?:thead|tbody|tfoot)\b[^>]*>[\s\S]*?<\/(?:thead|tbody|tfoot)>|<tr\b[^>]*>[\s\S]*?<\/tr>))*/gi,
      (fragment) => `\n<table>\n${fragment}\n</table>\n`
    );
  }

  out = out.replace(/__TA_TBL_HOLD_(\d+)__/g, (_, i) => preserved[Number(i)] || "");
  return out;
}

function normalizeEmbeddedHtmlBlocks(input: string): string {
  const tableReady = normalizeHtmlTableFragments(input);
  if (!/<[a-z][\s\S]*?>/i.test(tableReady)) return tableReady;

  // Preserve <div data-image-slot="X" ...>...</div> placeholder boxes as safe markers
  const imageSlotTokens: string[] = [];
  let out = tableReady.replace(
    /<div\b[^>]*data-image-slot=["']([^"']+)["'][^>]*>([\s\S]*?)<\/div>/gi,
    (_, slotId: string, inner: string) => {
      const cleanLines = inner
        .split(/<\/p>|<br\s*\/?>|\n/gi)
        .map((seg) => seg.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim())
        .filter(Boolean);
      const token = `__TA_IMAGE_SLOT_${imageSlotTokens.length}__`;
      imageSlotTokens.push(
        `[image_slot id="${slotId.trim()}" lines="${encodeURIComponent(JSON.stringify(cleanLines))}"]`
      );
      return `\n${token}\n`;
    }
  );

  out = out
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "");

  // Convert <figure>...<img>...<figcaption>...</figcaption></figure> to Markdown image with caption
  out = out.replace(/<figure\b[^>]*>([\s\S]*?)<\/figure>/gi, (_, inner: string) => {
    const imgTag = /<img\b[^>]*>/i.exec(inner)?.[0] || "";
    if (!imgTag) return "";
    const src =
      /\bsrc=["']([^"']+)["']/i.exec(imgTag)?.[1] || "";
    const safeUrl = isSafeMediaUrl(src);
    if (!safeUrl) return "";
    const alt = (/\balt=["']([^"']*)["']/i.exec(imgTag)?.[1] || "")
      .replace(/[\[\]]+/g, "")
      .trim();
    const capRaw = /<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i.exec(inner)?.[1] || "";
    const caption = capRaw.replace(/<[^>]+>/g, "").replace(/["\r\n]+/g, " ").trim();
    return caption
      ? `\n![${alt}](${safeUrl} "${caption}")\n`
      : `\n![${alt}](${safeUrl})\n`;
  });

  // Convert standalone <img ...> tags
  out = out.replace(/<img\b[^>]*>/gi, (imgTag: string) => {
    const src = /\bsrc=["']([^"']+)["']/i.exec(imgTag)?.[1] || "";
    const safeUrl = isSafeMediaUrl(src);
    if (!safeUrl) return "";
    const alt = (/\balt=["']([^"']*)["']/i.exec(imgTag)?.[1] || "")
      .replace(/[\[\]]+/g, "")
      .trim();
    return `\n![${alt}](${safeUrl})\n`;
  });

  // Convert HTML <table>...</table> into Markdown table
  out = out.replace(/<table\b[^>]*>([\s\S]*?)<\/table>/gi, (_, tableInner: string) => {
    const trMatches = Array.from(tableInner.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi));
    const rows = trMatches
      .map((m) =>
        Array.from(m[1].matchAll(/<(?:th|td)\b[^>]*>([\s\S]*?)<\/(?:th|td)>/gi)).map((c) =>
          stripInlineHtmlTags(c[1]).replace(/\|/g, "\\|")
        )
      )
      .filter((cells) => cells.some(Boolean));
    if (rows.length === 0) return "";
    const colCount = Math.max(...rows.map((r) => r.length));
    const pad = (r: string[]) => Array.from({ length: colCount }, (_, idx) => r[idx] || "");
    const header = pad(rows[0]);
    const sep = Array.from({ length: colCount }, () => "---");
    const body = rows.slice(1).map(pad);
    return `\n| ${header.join(" | ")} |\n| ${sep.join(" | ")} |\n${body.map((r) => `| ${r.join(" | ")} |`).join("\n")}\n`;
  });

  // Convert lists <ul> / <ol>
  out = out.replace(/<(ul|ol)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, tag: string, listInner: string) => {
    const ordered = tag.toLowerCase() === "ol";
    let idx = 1;
    const items = Array.from(listInner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi))
      .map((m) => stripInlineHtmlTags(m[1]))
      .filter(Boolean)
      .map((txt) => (ordered ? `${idx++}. ${txt}` : `- ${txt}`));
    return items.length > 0 ? `\n${items.join("\n")}\n` : "";
  });

  // Headings, blockquotes, paragraphs
  out = out
    .replace(/<h[12]\b[^>]*>([\s\S]*?)<\/h[12]>/gi, (_, t: string) => `\n## ${stripInlineHtmlTags(t)}\n`)
    .replace(/<h[3-6]\b[^>]*>([\s\S]*?)<\/h[3-6]>/gi, (_, t: string) => `\n### ${stripInlineHtmlTags(t)}\n`)
    .replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, t: string) => `\n> ${stripInlineHtmlTags(t)}\n`)
    .replace(/<hr\s*\/?>/gi, "\n---\n")
    .replace(/<\/(?:p|div|section|article|figcaption|figure)>/gi, "\n")
    .replace(/<(?:p|div|section|article)\b[^>]*>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n");

  // Clean remaining inline tags on lines that still contain HTML
  const cleaned = out
    .split("\n")
    .map((line) => (/<[a-z/][^>]*>/i.test(line) ? stripInlineHtmlTags(line) : line))
    .join("\n");

  return cleaned.replace(
    /__TA_IMAGE_SLOT_(\d+)__/g,
    (_, i: string) => imageSlotTokens[Number(i)] || ""
  );
}

export function parseBlogMarkdown(markdown: string): MarkdownBlock[] {
  const normalized = normalizeEmbeddedHtmlBlocks(decodeHtmlEntities(markdown || "").replace(/\r\n/g, "\n"));
  const lines = normalized.split("\n");
  const blocks: MarkdownBlock[] = [];
  let i = 0;
  let headingCounter = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      i += 1;
      continue;
    }

    // [image_slot ...] placeholder block from Google Sheets sync
    const slotMatch = /^\[image_slot\b([^\]]*)\]$/i.exec(line);
    if (slotMatch) {
      const attrs = parseShortcodeAttrs(slotMatch[1] || "");
      let linesArr: string[] = [];
      try {
        const decoded = decodeURIComponent(attrs.lines || "[]");
        const parsed = JSON.parse(decoded);
        if (Array.isArray(parsed)) {
          linesArr = parsed.map((v) => String(v)).filter(Boolean);
        }
      } catch {
        linesArr = [];
      }
      blocks.push({
        type: "image_slot",
        slot: attrs.id || "1",
        lines: linesArr,
      });
      i += 1;
      continue;
    }

    // [ad] shortcode
    if (/^\[ad\]$/i.test(line)) {
      blocks.push({ type: "ad" });
      i += 1;
      continue;
    }

    // [scan ...] shortcode (standalone line)
    const scanMatch = /^\[scan\b([^\]]*)\]$/i.exec(line);
    if (scanMatch) {
      blocks.push(buildScanBlock(scanMatch[1] || ""));
      i += 1;
      continue;
    }

    // [youtube ...] shortcode or standalone YouTube URL
    const ytMatch = /^\[youtube\b([^\]]*)\]$/i.exec(line);
    if (ytMatch) {
      const attrs = parseShortcodeAttrs(ytMatch[1] || "");
      const vid = extractYouTubeId(attrs.id || attrs.url || "");
      if (vid) {
        blocks.push({
          type: "youtube",
          videoId: vid,
          title: attrs.title || "วิดีโอแนะนำการเดินทาง",
        });
        i += 1;
        continue;
      }
    }
    if (/^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(line)) {
      const vid = extractYouTubeId(line);
      if (vid) {
        blocks.push({
          type: "youtube",
          videoId: vid,
          title: "วิดีโอแนะนำจาก YouTube",
        });
        i += 1;
        continue;
      }
    }

    // Markdown Image ![alt](url "caption")
    const imgMatch = /^!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\)$/.exec(line);
    if (imgMatch) {
      const safeUrl = isSafeMediaUrl(imgMatch[2]);
      if (safeUrl) {
        const alt = (imgMatch[1] || "").trim();
        blocks.push({
          type: "image",
          alt,
          url: safeUrl,
          caption: (imgMatch[3] || "").trim() || undefined,
          missingAlt: alt.length === 0,
        });
        i += 1;
        continue;
      }
    }

    // Headings (treat single # inside body as H2 to preserve strict single-H1 rule on page)
    const hMatch = /^(#{1,3})\s+(.+)$/.exec(line);
    if (hMatch) {
      const rawLevel = hMatch[1].length;
      const level: 2 | 3 = rawLevel >= 3 ? 3 : 2;
      const text = hMatch[2].trim();
      headingCounter += 1;
      blocks.push({
        type: "heading",
        level,
        id: makeHeadingId(text, headingCounter),
        text,
      });
      i += 1;
      continue;
    }

    // Markdown Table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length) {
        const rLine = lines[i].trim();
        if (!rLine || !rLine.includes("|")) break;
        rows.push(splitTableRow(rLine));
        i += 1;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    // Blockquote
    if (line.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i += 1;
      }
      blocks.push({ type: "blockquote", text: quoteLines.join(" ") });
      continue;
    }

    // Unordered or Ordered list
    if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      const ordered = /^\d+\.\s+/.test(line);
      const items: string[] = [];
      while (i < lines.length) {
        const l = lines[i].trim();
        if (ordered && /^\d+\.\s+/.test(l)) {
          items.push(l.replace(/^\d+\.\s+/, ""));
          i += 1;
        } else if (!ordered && /^[-*]\s+/.test(l)) {
          items.push(l.replace(/^[-*]\s+/, ""));
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }

    // Paragraph (collect until blank line or structural prefix)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const l = lines[i].trim();
      if (
        !l ||
        /^(#{1,3})\s+/.test(l) ||
        /^!\[/.test(l) ||
        /^\[(ad|scan|youtube)\b/i.test(l) ||
        /^>/.test(l) ||
        /^[-*]\s+/.test(l) ||
        /^\d+\.\s+/.test(l) ||
        (l.includes("|") && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(l);
      i += 1;
    }
    if (paraLines.length > 0) {
      pushParagraphWithInlineScans(blocks, paraLines.join(" "));
    } else {
      i += 1;
    }
  }

  return blocks;
}

export function extractTocFromBlocks(blocks: MarkdownBlock[]): TocItem[] {
  return blocks
    .filter((b): b is Extract<MarkdownBlock, { type: "heading" }> => b.type === "heading" && b.level === 2)
    .map((b) => ({ id: b.id, text: b.text }));
}

export function parseInlineTokens(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = pattern.exec(text || "")) !== null) {
    if (m.index > lastIndex) {
      tokens.push({ type: "text", value: text.slice(lastIndex, m.index) });
    }
    const raw = m[0];
    if (raw.startsWith("**") && raw.endsWith("**")) {
      tokens.push({ type: "bold", value: raw.slice(2, -2) });
    } else if (raw.startsWith("`") && raw.endsWith("`")) {
      tokens.push({ type: "code", value: raw.slice(1, -1) });
    } else {
      const lm = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(raw);
      if (lm) {
        const safeHref = isSafeLinkUrl(lm[2]);
        if (safeHref) {
          tokens.push({ type: "link", label: lm[1], href: safeHref });
        } else {
          tokens.push({ type: "text", value: lm[1] });
        }
      } else {
        tokens.push({ type: "text", value: raw });
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < (text || "").length) {
    tokens.push({ type: "text", value: text.slice(lastIndex) });
  }
  return tokens;
}

export interface MarkdownH2Section {
  index: number;
  headingLine: string;
  title: string;
  fullSection: string;
  startOffset: number;
  endOffset: number;
}

/**
 * Splits Markdown into top-level `## ` H2 sections with exact character offsets
 * so the AI Grounded Rewrite Drawer can safely inspect and replace a single section.
 */
export function extractMarkdownH2Sections(markdown: string): MarkdownH2Section[] {
  const normalized = (markdown || "").replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  const matches: Array<{ lineIdx: number; headingLine: string; title: string; offset: number }> = [];

  let offset = 0;
  let inCodeFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^```/.test(line.trim())) {
      inCodeFence = !inCodeFence;
    }
    if (!inCodeFence) {
      const m = /^##\s+(.+)$/.exec(line.trim());
      if (m) {
        matches.push({
          lineIdx: i,
          headingLine: line.trim(),
          title: m[1].trim(),
          offset,
        });
      }
    }
    offset += line.length + 1;
  }

  return matches.map((cur, idx) => {
    const nextOffset = idx + 1 < matches.length ? matches[idx + 1].offset : normalized.length;
    return {
      index: idx,
      headingLine: cur.headingLine,
      title: cur.title,
      fullSection: normalized.slice(cur.offset, nextOffset).trim(),
      startOffset: cur.offset,
      endOffset: nextOffset,
    };
  });
}

/**
 * Replaces a single H2 section by index while leaving the rest of the article intact.
 */
export function replaceMarkdownH2Section(
  markdown: string,
  sectionIndex: number,
  replacementSection: string
): string {
  const normalized = (markdown || "").replace(/\r\n/g, "\n");
  const sections = extractMarkdownH2Sections(normalized);
  const target = sections[sectionIndex];
  if (!target) {
    return normalized;
  }
  const cleanReplacement = (replacementSection || "").replace(/\r\n/g, "\n").trim();
  if (!cleanReplacement) {
    return normalized;
  }
  const ensuredHeading = /^##\s+/m.test(cleanReplacement.split("\n")[0] || "")
    ? cleanReplacement
    : `${target.headingLine}\n\n${cleanReplacement}`;

  const before = normalized.slice(0, target.startOffset).trimEnd();
  const after = normalized.slice(target.endOffset).trimStart();
  const parts = [before, ensuredHeading, after].filter(Boolean);
  return parts.join("\n\n");
}
