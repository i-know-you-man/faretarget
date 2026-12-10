export type MarkdownBlock =
  | { type: "heading"; level: 2 | 3; id: string; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "blockquote"; text: string }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "image"; alt: string; url: string; caption?: string; missingAlt: boolean }
  | { type: "scan"; origin: string; dest: string; label: string }
  | { type: "youtube"; videoId: string; title: string }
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
  return {
    type: "scan",
    origin: attrs.origin || "BKK,DMK",
    dest: attrs.dest || "METRO_TYO",
    label: attrs.label || "สแกนเทียบราคาตั๋วตอนนี้",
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

export function parseBlogMarkdown(markdown: string): MarkdownBlock[] {
  const lines = decodeHtmlEntities(markdown || "").replace(/\r\n/g, "\n").split("\n");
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
