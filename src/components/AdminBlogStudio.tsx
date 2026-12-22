"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { upgradePostInfographicToPng } from "@/components/AdminAutomationPanel";
import { renderBlogCoverToPngBlob } from "@/lib/infographic-canvas";
import { buildCleanSeoImageSlug, sanitizeVisualCopy } from "@/lib/blog-visual-labels";
import { AdminIcon, type AdminIconName } from "@/components/AdminEditorialIcons";
import { BlogArticleRenderer } from "@/components/BlogArticleRenderer";
import { BrandIcon, TargetAirLogo } from "@/components/BrandIcons";
import {
  extractMarkdownH2Sections,
  extractYouTubeId,
  normalizeHtmlTableFragments,
  replaceMarkdownH2Section,
} from "@/lib/blog-markdown";
import { auditBlogPostSeo } from "@/lib/blog-seo-audit";
import { INSTANT_FALLBACK_CATALOG } from "@/lib/catalog";
import { PLACE_KEYWORD_MAP } from "@/lib/group-question-parser";

const AdminAutomationPanel = dynamic(
  () => import("@/components/AdminAutomationPanel").then((m) => m.AdminAutomationPanel),
  { ssr: false }
);
const AdminFacebookPanel = dynamic(
  () => import("@/components/AdminFacebookPanel").then((m) => m.AdminFacebookPanel),
  { ssr: false }
);
const AdminGearPanel = dynamic(
  () => import("@/components/AdminGearPanel").then((m) => m.AdminGearPanel),
  { ssr: false }
);
const AdminMediaPanel = dynamic(
  () => import("@/components/AdminMediaPanel").then((m) => m.AdminMediaPanel),
  { ssr: false }
);
import type { SocialPostQueueItem } from "@/lib/facebook-social";
import type { ConflictFreeSlotSuggestion } from "@/lib/social-scheduler";
import type { BlogFactCheckReport } from "@/lib/blog-fact-check";
import type {
  BlogCoverFocus,
  BlogFaqItem,
  BlogPost,
  BlogReferenceItem,
  BlogSeoAudit,
  BlogStatus,
  InfographicSpec,
} from "@/lib/blog-types";

/** Center-crops a Base64 image data URL to 1024x576 (16:9) on an HTML5 Canvas with no sidebars. */
function cropDataUrlTo16x9(dataUrl: string): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const targetW = 1024;
      const targetH = 576;
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas 2D context unavailable"));
        return;
      }

      const srcW = img.naturalWidth || img.width || targetW;
      const srcH = img.naturalHeight || img.height || targetH;
      const scale = Math.max(targetW / srcW, targetH / srcH);
      const drawW = srcW * scale;
      const drawH = srcH * scale;
      const dx = (targetW - drawW) / 2;
      const dy = (targetH - drawH) / 2;

      ctx.drawImage(img, dx, dy, drawW, drawH);
      const outMime = "image/jpeg";
      resolve({
        dataUrl: canvas.toDataURL(outMime, 0.92),
        mimeType: outMime,
      });
    };
    img.onerror = () => reject(new Error("ไม่สามารถโหลดรูปภาพเพื่อตัดสัดส่วน 16:9 ได้"));
    img.src = dataUrl;
  });
}

function normalizeStudioAirportCode(raw: string): string {
  const c = (raw || "").trim().toUpperCase();
  if (c === "METRO_TYO") return "TYO";
  if (c === "METRO_OSA") return "OSA";
  if (c === "BKK,DMK" || c === "BKK, DMK" || c === "METRO_BKK") return "BKK";
  return c;
}

interface AirportSuggestionItem {
  code: string;
  label: string;
  searchTokens: string;
}

const ADMIN_AIRPORT_SUGGESTIONS: AirportSuggestionItem[] = (() => {
  const out: AirportSuggestionItem[] = [];
  const seen = new Set<string>();
  const add = (codeRaw: string, label: string, searchTokens: string) => {
    const code = normalizeStudioAirportCode(codeRaw);
    if (!code || seen.has(code)) return;
    seen.add(code);
    out.push({ code, label, searchTokens: `${code} ${label} ${searchTokens}`.toLowerCase() });
  };

  // Country-group options (major international hubs)
  add("COUNTRY_CN", "COUNTRY_CN - จีน (เมืองหลัก International)", "จีน china เมืองหลัก international pvg pek tfu can ckg เซี่ยงไฮ้ ปักกิ่ง เฉิงตู กวางโจว ฉงชิ่ง");
  add("COUNTRY_JP", "COUNTRY_JP - ญี่ปุ่น (เมืองหลัก International)", "ญี่ปุ่น japan เมืองหลัก international tyo nrt hnd osa kix cts fuk ngo oka โตเกียว โอซาก้า ซัปโปโร ฟุกุโอกะ");
  add("COUNTRY_KR", "COUNTRY_KR - เกาหลีใต้ (เมืองหลัก International)", "เกาหลี เกาหลีใต้ south korea เมืองหลัก international icn gmp pus cju โซล อินชอน ปูซาน เชจู");
  add("COUNTRY_TW", "COUNTRY_TW - ไต้หวัน (เมืองหลัก International)", "ไต้หวัน taiwan เมืองหลัก international tpe tsa khh ไทเป เกาสง");
  add("COUNTRY_VN", "COUNTRY_VN - เวียดนาม (เมืองหลัก International)", "เวียดนาม vietnam เมืองหลัก international dad han sgn pqc ดานัง ฮานอย โฮจิมินห์ ฟูก๊วก");
  add("COUNTRY_FR", "COUNTRY_FR - ฝรั่งเศส / ยุโรป (เมืองหลัก International)", "ฝรั่งเศส ยุโรป france europe cdg ory nce ปารีส");

  // Popular hubs & Chinese international airports
  add("BKK", "BKK - กรุงเทพฯ (สุวรรณภูมิ)", "bangkok suvarnabhumi กรุงเทพ ไทย");
  add("DMK", "DMK - กรุงเทพฯ (ดอนเมือง)", "bangkok don mueang กรุงเทพ ดอนเมือง ไทย");
  add("PVG", "PVG - เซี่ยงไฮ้ (ผู่ตง)", "shanghai pudong จีน china เซี่ยงไฮ้");
  add("PEK", "PEK - ปักกิ่ง", "beijing จีน china ปักกิ่ง");
  add("TFU", "TFU - เฉิงตู (เทียนฟู่)", "chengdu tianfu จีน china เฉิงตู");
  add("CAN", "CAN - กวางโจว", "guangzhou จีน china กวางโจว กว่างโจว");
  add("CKG", "CKG - ฉงชิ่ง", "chongqing จีน china ฉงชิ่ง");
  add("TYO", "TYO - โตเกียว (ทุกสนามบิน)", "tokyo nrt hnd โตเกียว ญี่ปุ่น japan");
  add("OSA", "OSA - โอซาก้า (ทุกสนามบิน)", "osaka kansai kix itm โอซาก้า คันไซ เกียวโต ญี่ปุ่น japan");

  for (const entry of PLACE_KEYWORD_MAP) {
    const code = normalizeStudioAirportCode(entry.code);
    add(code, `${code} - ${entry.labelTh}`, entry.keywords.join(" "));
  }
  for (const item of INSTANT_FALLBACK_CATALOG) {
    const code = normalizeStudioAirportCode(item.code);
    if (code.startsWith("COUNTRY_")) continue;
    add(code, `${code} - ${item.th_title}`, `${item.en_title} ${item.q}`);
  }
  return out;
})();

function filterAirportSuggestions(query: string): AirportSuggestionItem[] {
  const q = (query || "").trim().toLowerCase();
  if (!q) return ADMIN_AIRPORT_SUGGESTIONS.slice(0, 10);
  return ADMIN_AIRPORT_SUGGESTIONS.filter((item) => item.searchTokens.includes(q)).slice(0, 10);
}

function buildImageSnippetWithCaption(url: string, alt: string, caption?: string): string {
  const cleanUrl = url.trim();
  const cleanAlt = (alt || "ภาพประกอบบทความ FareTarget").replace(/"/g, "&quot;").trim();
  const cleanCap = (caption || "").trim();
  if (cleanCap) {
    return `\n<figure>\n  <img src="${cleanUrl}" alt="${cleanAlt}" />\n  <figcaption>${cleanCap}</figcaption>\n</figure>\n`;
  }
  return `\n![${cleanAlt}](${cleanUrl})\n`;
}

function markdownToEditableHtml(md: string): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  const inline = (txt: string) =>
    esc(txt)
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\)/g, '<a href="$2">$1</a>');

  // Preserve <figure> and <table> blocks first so Live mode never escapes them as literal text
  const figurePlaceholders: string[] = [];
  let pre = normalizeHtmlTableFragments(md || "").replace(
    /<figure\b[^>]*>[\s\S]*?<\/figure>/gi,
    (m) => {
      const idx = figurePlaceholders.length;
      figurePlaceholders.push(m);
      return `\n__FIG_PLACEHOLDER_${idx}__\n`;
    }
  );
  const tablePlaceholders: string[] = [];
  pre = pre.replace(/<table\b[^>]*>[\s\S]*?<\/table>/gi, (m) => {
    const idx = tablePlaceholders.length;
    tablePlaceholders.push(m);
    return `\n__TBL_PLACEHOLDER_${idx}__\n`;
  });
  const slotPlaceholders: string[] = [];
  pre = pre.replace(
    /<div\b[^>]*data-image-slot=["'][^"']+["'][^>]*>[\s\S]*?<\/div>/gi,
    (m) => {
      const idx = slotPlaceholders.length;
      slotPlaceholders.push(m);
      return `\n__SLOT_PLACEHOLDER_${idx}__\n`;
    }
  );

  const lines = pre.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line) {
      i += 1;
      continue;
    }

    const ph = /^__FIG_PLACEHOLDER_(\d+)__$/.exec(line);
    if (ph) {
      out.push(figurePlaceholders[Number(ph[1])] || "");
      i += 1;
      continue;
    }

    const tph = /^__TBL_PLACEHOLDER_(\d+)__$/.exec(line);
    if (tph) {
      out.push(tablePlaceholders[Number(tph[1])] || "");
      i += 1;
      continue;
    }

    const sph = /^__SLOT_PLACEHOLDER_(\d+)__$/.exec(line);
    if (sph) {
      out.push(slotPlaceholders[Number(sph[1])] || "");
      i += 1;
      continue;
    }

    const imgMatch = /^!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\)$/.exec(line);
    if (imgMatch) {
      const alt = esc(imgMatch[1] || "");
      const src = esc(imgMatch[2] || "");
      const cap = esc(imgMatch[3] || "");
      out.push(
        `<figure><img src="${src}" alt="${alt}" /><figcaption>${cap || "คลิกเพื่อแก้ไขคำบรรยายใต้ภาพ..."}</figcaption></figure>`
      );
      i += 1;
      continue;
    }

    const hMatch = /^(#{1,3})\s+(.+)$/.exec(line);
    if (hMatch) {
      const tag = hMatch[1].length >= 3 ? "h3" : "h2";
      out.push(`<${tag}>${inline(hMatch[2].trim())}</${tag}>`);
      i += 1;
      continue;
    }

    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      lines[i + 1].includes("|") &&
      lines[i + 1].includes("-")
    ) {
      const headers = line.replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes("|")) {
        rows.push(
          lines[i].trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim())
        );
        i += 1;
      }
      out.push(
        `<table><thead><tr>${headers.map((h) => `<th>${inline(h)}</th>`).join("")}</tr></thead><tbody>${rows
          .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`)
          .join("")}</tbody></table>`
      );
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(`<li>${inline(lines[i].trim().replace(/^[-*]\s+/, ""))}</li>`);
        i += 1;
      }
      out.push(`<ul>${items.join("")}</ul>`);
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(`<li>${inline(lines[i].trim().replace(/^\d+\.\s+/, ""))}</li>`);
        i += 1;
      }
      out.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    if (line.startsWith(">")) {
      out.push(`<blockquote>${inline(line.replace(/^>\s?/, ""))}</blockquote>`);
      i += 1;
      continue;
    }

    if (/^<(h[1-6]|p|ul|ol|table|blockquote|div|hr)/i.test(line)) {
      out.push(raw);
      i += 1;
      continue;
    }

    out.push(`<p>${inline(line)}</p>`);
    i += 1;
  }

  return out.join("\n");
}

function detectRouteFromH1(h1Text: string): { origin: string; dest: string } {
  const text = (h1Text || "").trim().toLowerCase();
  if (!text) return { origin: "BKK", dest: "" };

  const sortedEntries = [...PLACE_KEYWORD_MAP].sort(
    (a, b) => Math.max(...b.keywords.map((k) => k.length)) - Math.max(...a.keywords.map((k) => k.length))
  );

  let foundThai: { code: string; idx: number } | null = null;
  let foundForeign: { code: string; idx: number } | null = null;

  for (const entry of sortedEntries) {
    for (const kw of entry.keywords) {
      const idx = text.indexOf(kw.toLowerCase());
      if (idx === -1) continue;
      const normCode = normalizeStudioAirportCode(entry.code);
      if (entry.isThailand) {
        if (!foundThai || idx < foundThai.idx) {
          foundThai = { code: normCode, idx };
        }
      } else if (!foundForeign || idx < foundForeign.idx) {
        foundForeign = { code: normCode, idx };
      }
      break;
    }
  }

  if (foundThai && foundForeign) {
    if (foundThai.idx <= foundForeign.idx) {
      return { origin: foundThai.code || "BKK", dest: foundForeign.code };
    }
    return { origin: foundForeign.code, dest: foundThai.code || "BKK" };
  }
  if (foundForeign) {
    return { origin: "BKK", dest: foundForeign.code };
  }
  if (foundThai) {
    return { origin: "BKK", dest: foundThai.code === "BKK" ? "" : foundThai.code };
  }
  return { origin: "BKK", dest: "" };
}

function htmlToCleanMarkdown(rawHtml: string): string {
  if (typeof window === "undefined" || !rawHtml.trim()) return "";
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, "text/html");
    doc.querySelectorAll("script, style, meta, link, noscript").forEach((el) => el.remove());

    const cleanInline = (txt: string) => txt.replace(/\u00a0/g, " ").replace(/\s+/g, " ");

    const convertTable = (table: Element): string => {
      const rows = Array.from(table.querySelectorAll("tr")).map((tr) =>
        Array.from(tr.querySelectorAll("th, td")).map((cell) =>
          cleanInline(cell.textContent || "").replace(/\|/g, "\\|").trim()
        )
      ).filter((cells) => cells.some(Boolean));
      if (rows.length === 0) return "";
      const colCount = Math.max(...rows.map((r) => r.length));
      const pad = (r: string[]) =>
        Array.from({ length: colCount }, (_, i) => r[i] || "");
      const header = pad(rows[0]);
      const sep = Array.from({ length: colCount }, () => "---");
      const body = rows.slice(1).map(pad);
      const lines = [
        `| ${header.join(" | ")} |`,
        `| ${sep.join(" | ")} |`,
        ...body.map((r) => `| ${r.join(" | ")} |`),
      ];
      return `\n${lines.join("\n")}\n`;
    };

    const walk = (node: Node, listDepth = 0): string => {
      if (node.nodeType === Node.TEXT_NODE) {
        return (node.textContent || "").replace(/\u00a0/g, " ");
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return "";
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();

      if (tag === "br") return "\n";
      if (tag === "hr") return "\n---\n";
      if (tag === "table") return convertTable(el);
      if (tag === "figure") {
        const img = el.querySelector("img");
        const src = (img?.getAttribute("src") || "").trim();
        if (!src) return "";
        const alt = (img?.getAttribute("alt") || "").trim();
        const capRaw = cleanInline(el.querySelector("figcaption")?.textContent || "").trim();
        const cap = capRaw === "คลิกเพื่อแก้ไขคำบรรยายใต้ภาพ..." ? "" : capRaw;
        return buildImageSnippetWithCaption(src, alt, cap);
      }
      if (tag === "img") {
        const src = (el.getAttribute("src") || "").trim();
        if (!src) return "";
        const alt = (el.getAttribute("alt") || "").trim();
        return `\n![${alt}](${src})\n`;
      }

      const childrenText = () =>
        Array.from(el.childNodes)
          .map((c) => walk(c, listDepth))
          .join("");

      if (tag === "h1" || tag === "h2") {
        const t = cleanInline(childrenText()).trim();
        return t ? `\n## ${t}\n` : "";
      }
      if (tag === "h3" || tag === "h4" || tag === "h5" || tag === "h6") {
        const t = cleanInline(childrenText()).trim();
        return t ? `\n### ${t}\n` : "";
      }
      if (tag === "strong" || tag === "b") {
        const t = cleanInline(childrenText()).trim();
        return t ? `**${t}**` : "";
      }
      if (tag === "em" || tag === "i") {
        const t = cleanInline(childrenText()).trim();
        return t ? `*${t}*` : "";
      }
      if (tag === "code") {
        const t = (el.textContent || "").trim();
        return t ? `\`${t}\`` : "";
      }
      if (tag === "a") {
        const href = (el.getAttribute("href") || "").trim();
        const t = cleanInline(childrenText()).trim();
        if (t && (/^https?:\/\//i.test(href) || href.startsWith("/"))) {
          return `[${t}](${href})`;
        }
        return t;
      }
      if (tag === "blockquote") {
        const t = childrenText()
          .trim()
          .split(/\n+/)
          .map((line) => `> ${line.trim()}`)
          .join("\n");
        return t ? `\n${t}\n` : "";
      }
      if (tag === "ul" || tag === "ol") {
        const isOrdered = tag === "ol";
        const indent = "  ".repeat(listDepth);
        let idx = 1;
        const items = Array.from(el.children)
          .filter((c) => c.tagName.toLowerCase() === "li")
          .map((li) => {
            const inner = Array.from(li.childNodes)
              .map((c) => walk(c, listDepth + 1))
              .join("")
              .replace(/\n{2,}/g, "\n")
              .trim();
            const prefix = isOrdered ? `${idx++}. ` : "- ";
            return `${indent}${prefix}${inner}`;
          })
          .filter(Boolean);
        return items.length > 0 ? `\n${items.join("\n")}\n` : "";
      }
      if (tag === "li") {
        return `${cleanInline(childrenText()).trim()}\n`;
      }
      if (tag === "p" || tag === "div" || tag === "section" || tag === "article") {
        const t = childrenText().trim();
        return t ? `\n${t}\n` : "";
      }
      return childrenText();
    };

    return walk(doc.body)
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  } catch {
    return "";
  }
}

interface StatusCounts {
  all: number;
  pending_review: number;
  draft: number;
  published: number;
  archived: number;
}

interface EditorFormState {
  id?: string;
  slug: string;
  status: BlogStatus;
  lang: "th" | "en" | "de";
  translation_group_id: string;
  h1: string;
  meta_title: string;
  meta_description: string;
  og_title: string;
  og_description: string;
  excerpt: string;
  cover_image_url: string;
  cover_image_alt: string;
  cover_focus: BlogCoverFocus;
  category: string;
  tagsText: string;
  content_markdown: string;
  faqs_json: BlogFaqItem[];
  references_json: BlogReferenceItem[];
  infographic_json?: InfographicSpec | null;
  cta_origin: string;
  cta_dest: string;
  cta_label: string;
  ai_generated: boolean;
  ai_provider?: string;
  admin_notes: string;
  author_name: string;
  published_at?: string | null;
}

const EMPTY_FORM: EditorFormState = {
  slug: "",
  status: "draft",
  lang: "th",
  translation_group_id: "",
  h1: "",
  meta_title: "",
  meta_description: "",
  og_title: "",
  og_description: "",
  excerpt: "",
  cover_image_url: "",
  cover_image_alt: "",
  cover_focus: "center",
  category: "guides",
  tagsText: "",
  content_markdown: "",
  faqs_json: [],
  references_json: [],
  infographic_json: null,
  cta_origin: "BKK,DMK",
  cta_dest: "",
  cta_label: "",
  ai_generated: false,
  ai_provider: "",
  admin_notes: "",
  author_name: "FareTarget Editorial",
  published_at: null,
};

function postToForm(p: BlogPost): EditorFormState {
  return {
    id: p.id,
    slug: p.slug,
    status: p.status,
    lang: p.lang,
    translation_group_id: p.translation_group_id || "",
    h1: p.h1,
    meta_title: p.meta_title,
    meta_description: p.meta_description,
    og_title: p.og_title || "",
    og_description: p.og_description || "",
    excerpt: p.excerpt,
    cover_image_url: p.cover_image_url,
    cover_image_alt: p.cover_image_alt,
    cover_focus: p.cover_focus || "center",
    category: p.category,
    tagsText: p.tags.join(", "),
    content_markdown: normalizeHtmlTableFragments(p.content_markdown || ""),
    faqs_json: p.faqs_json || [],
    references_json: p.references_json || [],
    infographic_json: p.infographic_json ?? null,
    cta_origin: p.cta_origin || "BKK,DMK",
    cta_dest: p.cta_dest || "",
    cta_label: p.cta_label || "",
    ai_generated: Boolean(p.ai_generated),
    ai_provider: p.ai_provider || "",
    admin_notes: p.admin_notes || "",
    author_name: p.author_name || "FareTarget Editorial",
    published_at: p.published_at || null,
  };
}

function statusBadgeStyle(status: BlogStatus): React.CSSProperties {
  if (status === "published") {
    return { background: "#ECFDF5", color: "#047857", border: "1px solid #A7F3D0" };
  }
  if (status === "pending_review") {
    return { background: "#FEF3C7", color: "#92400E", border: "1px solid #FDE68A" };
  }
  if (status === "approved" || status === "scheduled") {
    return { background: "#EDE9FE", color: "#5B21B6", border: "1px solid #C4B5FD" };
  }
  if (status === "archived") {
    return { background: "#F1F5F9", color: "#475569", border: "1px solid #CBD5E1" };
  }
  return { background: "#EFF6FF", color: "#1D4ED8", border: "1px solid #BFDBFE" };
}

function statusLabel(status: BlogStatus): string {
  switch (status) {
    case "published":
      return "เผยแพร่แล้ว";
    case "approved":
    case "scheduled":
      return "ตั้งเวลา Publish";
    case "pending_review":
      return "รอ Admin ตรวจ";
    case "archived":
      return "เก็บถาวร";
    default:
      return "ฉบับร่าง";
  }
}

type StudioMode = "editor" | "automation" | "facebook" | "gear" | "media";

const TAB_QUERY_TO_MODE: Record<string, StudioMode> = {
  articles: "editor",
  editor: "editor",
  research: "automation",
  automation: "automation",
  media: "media",
  facebook: "facebook",
  gear: "gear",
};

const MODE_TO_TAB_QUERY: Record<StudioMode, string> = {
  editor: "articles",
  automation: "research",
  media: "media",
  facebook: "facebook",
  gear: "gear",
};

function readStudioModeFromUrl(): StudioMode {
  if (typeof window === "undefined") return "editor";
  const raw = new URLSearchParams(window.location.search).get("tab")?.trim().toLowerCase() || "";
  return TAB_QUERY_TO_MODE[raw] || "editor";
}

export function AdminBlogStudio() {
  const [authLoading, setAuthLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [secretConfigured, setSecretConfigured] = useState(true);
  const [isLocalHost, setIsLocalHost] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [authError, setAuthError] = useState("");

  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [counts, setCounts] = useState<StatusCounts>({
    all: 0,
    pending_review: 0,
    draft: 0,
    published: 0,
    archived: 0,
  });
  const [storageMode, setStorageMode] = useState<"supabase" | "local_dev">("local_dev");
  const [studioMode, setStudioMode] = useState<StudioMode>(readStudioModeFromUrl);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const nextTabParam = MODE_TO_TAB_QUERY[studioMode];
    if (url.searchParams.get("tab") !== nextTabParam) {
      url.searchParams.set("tab", nextTabParam);
    }
    if (studioMode !== "facebook") {
      url.searchParams.delete("sub");
    }
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, [studioMode]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      setStudioMode(readStudioModeFromUrl());
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  const [queuedCount, setQueuedCount] = useState(0);
  const [activeTab, setActiveTab] = useState<"all" | BlogStatus>("all");
  const [form, setForm] = useState<EditorFormState>(EMPTY_FORM);
  const [pendingBackup, setPendingBackup] = useState<{
    key: string;
    savedAt: string;
    form: EditorFormState;
  } | null>(null);
  const formRef = useRef<EditorFormState>(EMPTY_FORM);
  formRef.current = form;

  const getDraftBackupKey = useCallback((id?: string) => `ft_blog_draft_backup:${id || "new"}`, []);

  const hasMeaningfulDraft = useCallback((f: EditorFormState) => {
    return Boolean(
      (f.h1 || "").trim() ||
        (f.content_markdown || "").trim() ||
        (f.meta_description || "").trim() ||
        (f.cover_image_url || "").trim()
    );
  }, []);

  const saveDraftBackupSync = useCallback(
    (f: EditorFormState) => {
      if (typeof window === "undefined" || !hasMeaningfulDraft(f)) return;
      try {
        const key = getDraftBackupKey(f.id);
        window.localStorage.setItem(
          key,
          JSON.stringify({ savedAt: new Date().toISOString(), form: f })
        );
      } catch {
        // Ignore quota / privacy mode errors
      }
    },
    [getDraftBackupKey, hasMeaningfulDraft]
  );

  const clearDraftBackup = useCallback(
    (id?: string) => {
      if (typeof window === "undefined") return;
      try {
        window.localStorage.removeItem(getDraftBackupKey(id));
      } catch {
        // Ignore
      }
      setPendingBackup((prev) => (prev && prev.key === getDraftBackupKey(id) ? null : prev));
    },
    [getDraftBackupKey]
  );

  const adminFetch = useCallback(
    async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const merged: RequestInit = {
        ...init,
        credentials: "include",
      };
      const resp = await fetch(input, merged);
      if (resp.status !== 401) return resp;

      // Attempt sliding session refresh once, then retry original request
      try {
        const checkResp = await fetch("/api/admin/auth", {
          cache: "no-store",
          credentials: "include",
        });
        const checkJson = (await checkResp.json().catch(() => ({}))) as {
          authenticated?: boolean;
        };
        if (checkJson.authenticated) {
          return await fetch(input, merged);
        }
      } catch {
        // Fall through to backup + Thai error
      }

      saveDraftBackupSync(formRef.current);
      return resp;
    },
    [saveDraftBackupSync]
  );

  const formatAdminUnauthorizedMsg =
    "เซสชันหมดอายุ (401) ระบบสำรองฉบับร่างไว้ในเครื่องแล้ว กรุณาเข้าสู่ระบบใหม่เพื่อบันทึกต่อ — ข้อมูลที่วางไว้จะไม่สูญหาย";

  // Debounced auto-backup to localStorage when editing
  useEffect(() => {
    if (typeof window === "undefined" || !hasMeaningfulDraft(form)) return;
    const t = window.setTimeout(() => {
      saveDraftBackupSync(form);
    }, 900);
    return () => window.clearTimeout(t);
  }, [form, hasMeaningfulDraft, saveDraftBackupSync]);

  // Check if a saved local backup exists for the active draft slot
  useEffect(() => {
    if (typeof window === "undefined" || !authenticated) return;
    const key = getDraftBackupKey(form.id);
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) {
        setPendingBackup(null);
        return;
      }
      const parsed = JSON.parse(raw) as { savedAt?: string; form?: EditorFormState };
      if (!parsed?.form || !hasMeaningfulDraft(parsed.form)) {
        setPendingBackup(null);
        return;
      }
      const isDifferent =
        parsed.form.h1 !== form.h1 ||
        parsed.form.content_markdown !== form.content_markdown ||
        parsed.form.slug !== form.slug ||
        parsed.form.meta_description !== form.meta_description;
      if (isDifferent) {
        setPendingBackup({
          key,
          savedAt: parsed.savedAt || "",
          form: parsed.form,
        });
      } else {
        setPendingBackup(null);
      }
    } catch {
      setPendingBackup(null);
    }
    // Only re-check when switching active post slot or re-authenticating
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.id, authenticated, getDraftBackupKey, hasMeaningfulDraft]);
  const [viewMode, setViewMode] = useState<"split" | "edit" | "preview">("edit");
  const [mobileQueueOpen, setMobileQueueOpen] = useState(false);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [queueCollapsed, setQueueCollapsed] = useState(false);
  const [inspectorHidden, setInspectorHidden] = useState(false);
  const [navMenuOpen, setNavMenuOpen] = useState(false);
  const navMenuRef = useRef<HTMLDivElement | null>(null);
  const prevPanelsBeforeSplitRef = useRef<{ queueCollapsed: boolean; inspectorHidden: boolean } | null>(null);
  const [queueSearch, setQueueSearch] = useState("");
  const [inspectorOpen, setInspectorOpen] = useState({
    publish: true,
    seo: true,
    conversion: false,
    notes: false,
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [convertingPng, setConvertingPng] = useState(false);
  const [sendingLine, setSendingLine] = useState(false);
  const [lineFlexPreview, setLineFlexPreview] = useState<Record<string, unknown> | null>(null);
  const [factChecking, setFactChecking] = useState(false);
  const [factCheckReport, setFactCheckReport] = useState<BlogFactCheckReport | null>(null);
  const [scheduledAtInput, setScheduledAtInput] = useState<string>(() => {
    const tomorrow = new Date(Date.now() + 86_400_000);
    const bkkDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(tomorrow);
    return `${bkkDate}T09:00`;
  });
  const [bannerMsg, setBannerMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Quick modal-less uploader state
  const [pendingUploadAlt, setPendingUploadAlt] = useState("");
  const [uploadTarget, setUploadTarget] = useState<"inline" | "cover">("cover");
  const [youtubeDraftUrl, setYoutubeDraftUrl] = useState("");
  const [showYoutubeBox, setShowYoutubeBox] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const markdownRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const h1InputRef = useRef<HTMLInputElement | null>(null);
  const slugInputRef = useRef<HTMLInputElement | null>(null);
  const metaTitleRef = useRef<HTMLInputElement | null>(null);
  const metaDescRef = useRef<HTMLTextAreaElement | null>(null);
  const ogTitleRef = useRef<HTMLTextAreaElement | null>(null);
  const ogDescRef = useRef<HTMLTextAreaElement | null>(null);
  const coverAltRef = useRef<HTMLInputElement | null>(null);
  const tagsInputRef = useRef<HTMLInputElement | null>(null);
  const deepLinkedRef = useRef(false);
  const [slugOverrideUnlocked, setSlugOverrideUnlocked] = useState(false);
  const [generatingOgDraft, setGeneratingOgDraft] = useState(false);

  const seoAudit: BlogSeoAudit = useMemo(
    () =>
      auditBlogPostSeo({
        id: form.id,
        slug: form.slug,
        lang: form.lang,
        h1: form.h1,
        meta_title: form.meta_title,
        meta_description: form.meta_description,
        og_title: form.og_title,
        og_description: form.og_description,
        cover_image_url: form.cover_image_url,
        cover_image_alt: form.cover_image_alt,
        tags: form.tagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        content_markdown: normalizeHtmlTableFragments(form.content_markdown || ""),
        faqs_json: form.faqs_json,
        references_json: form.references_json,
      }),
    [form]
  );

  useEffect(() => {
    setFactCheckReport(null);
    setAiPendingProposal(null);
    setAiChatMessages([]);
    setAiMissingKeyError(null);
    setAiSelectedH2Idx(0);
    setShowAiPreviewModal(false);
    setAiPreviewVersion("new");
    setSlugOverrideUnlocked(false);
  }, [form.id]);

  const handleRunFactCheck = async () => {
    if (!form.content_markdown.trim()) {
      setBannerMsg({ type: "err", text: "กรุณามีเนื้อหาบทความก่อนกด AI Fact-Check" });
      return;
    }
    setFactChecking(true);
    setBannerMsg(null);
    try {
      const resp = await fetch("/api/admin/posts/fact-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          h1: form.h1,
          content_markdown: normalizeHtmlTableFragments(form.content_markdown || ""),
          origin: form.cta_origin,
          dest: form.cta_dest,
          references_json: form.references_json,
        }),
      });
      const json = (await resp.json()) as { report?: BlogFactCheckReport; error?: string };
      if (!resp.ok || !json.report) {
        setBannerMsg({ type: "err", text: json.error || "ตรวจสอบข้อเท็จจริงไม่สำเร็จ" });
        return;
      }
      setFactCheckReport(json.report);
      setBannerMsg({
        type: json.report.overallVerdict === "fail" ? "err" : "ok",
        text: `AI Fact-Check เสร็จสิ้น: คะแนนความน่าเชื่อถือ ${json.report.trustScore}/100 (${json.report.summaryTh})`,
      });
    } catch (err) {
      setBannerMsg({
        type: "err",
        text: err instanceof Error ? err.message : "เกิดข้อผิดพลาดระหว่างตรวจสอบข้อเท็จจริง",
      });
    } finally {
      setFactChecking(false);
    }
  };

  const [showAiAssist, setShowAiAssist] = useState(false);
  const [aiDrawerTab, setAiDrawerTab] = useState<"rewrite" | "visual">("rewrite");
  const [showAiPreviewModal, setShowAiPreviewModal] = useState(false);
  const [fbQueueByPostId, setFbQueueByPostId] = useState<Record<string, SocialPostQueueItem>>({});
  const [fbGraphConfigured, setFbGraphConfigured] = useState(false);
  const [fbAutoQueueAfterPublish, setFbAutoQueueAfterPublish] = useState(true);
  const [fbModalOpen, setFbModalOpen] = useState(false);
  const [fbModalLoading, setFbModalLoading] = useState(false);
  const [fbModalSubmitting, setFbModalSubmitting] = useState(false);
  const [fbModalError, setFbModalError] = useState<string | null>(null);
  const [fbDraftPost, setFbDraftPost] = useState<{
    id: string;
    slug: string;
    h1: string;
    status: string;
    meta_description: string;
    excerpt: string;
    content_markdown: string;
    cover_image_url: string;
    lang: "th" | "en" | "de";
    category: BlogPost["category"];
    cta_origin: string;
    cta_dest: string;
    infographic_json: BlogPost["infographic_json"];
  } | null>(null);
  const [fbCaptionInput, setFbCaptionInput] = useState("");
  const [fbFirstCommentInput, setFbFirstCommentInput] = useState("");
  const [fbScheduleMode, setFbScheduleMode] = useState<"auto" | "manual">("auto");
  const [fbManualDateTime, setFbManualDateTime] = useState("");
  const [fbAutoSlotSuggestion, setFbAutoSlotSuggestion] =
    useState<ConflictFreeSlotSuggestion | null>(null);
  const [fbDuplicateItem, setFbDuplicateItem] = useState<SocialPostQueueItem | null>(null);
  const [fbConfirmDuplicate, setFbConfirmDuplicate] = useState(false);
  const [fbImageUrlPreview, setFbImageUrlPreview] = useState("");
  const [fbCoverConverting, setFbCoverConverting] = useState(false);

  useEffect(() => {
    if (!fbModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !fbModalSubmitting) {
        setFbModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fbModalOpen, fbModalSubmitting]);
  const [aiPreviewVersion, setAiPreviewVersion] = useState<"new" | "original">("new");
  const [aiInstruction, setAiInstruction] = useState("");
  const [aiScope, setAiScope] = useState<"full" | "section">("full");
  const [aiSelectedH2Idx, setAiSelectedH2Idx] = useState(0);
  const [aiUseGrounding, setAiUseGrounding] = useState(true);
  const [aiMissingKeyError, setAiMissingKeyError] = useState<string | null>(null);
  const [aiDrawerError, setAiDrawerError] = useState<string | null>(null);
  const [aiChatMessages, setAiChatMessages] = useState<
    Array<{
      id: string;
      role: "user" | "assistant";
      text: string;
      groundingUsed?: boolean;
      sourceCount?: number;
    }>
  >([]);
  const [aiPendingProposal, setAiPendingProposal] = useState<{
    scope: "full" | "section";
    sectionIndex: number;
    sectionHeading: string;
    proposedH1: string;
    proposedMetaTitle?: string;
    proposedMetaDesc: string;
    proposedOgTitle?: string;
    proposedOgDesc?: string;
    proposedMarkdown: string;
    assistantNote: string;
    groundingUsed: boolean;
    model: string;
    sources: Array<{ title: string; url: string }>;
  } | null>(null);
  const [aiRunning, setAiRunning] = useState<
    "rewrite" | "image_prompt" | "batch_image_prompts" | "generate_cover" | "batch_generate" | null
  >(null);
  const [generatedImgPrompt, setGeneratedImgPrompt] = useState<{ imagePrompt: string; altText: string } | null>(null);
  const [batchImageSlots, setBatchImageSlots] = useState<
    Array<{ id: string; prompt: string; altText: string; targetHeading: string }>
  >([
    { id: "slot-1", prompt: "", altText: "", targetHeading: "Cover" },
  ]);
  const [batchImagePreviews, setBatchImagePreviews] = useState<
    Array<{
      id: string;
      prompt: string;
      altText: string;
      targetHeading: string;
      dataUrl: string;
      mimeType: string;
      aspectRatio: "16:9" | "1:1";
      selected: boolean;
      uploadedUrl?: string;
      actionState?: "idle" | "uploading" | "cover_done" | "inserted";
    }>
  >([]);
  const [batchGenProgress, setBatchGenProgress] = useState<{ current: number; total: number } | null>(null);
  const [batchUploadingSelected, setBatchUploadingSelected] = useState(false);
  const [batchAspectRatio, setBatchAspectRatio] = useState<"16:9" | "1:1">("16:9");
  const [sessionUploadedMedia, setSessionUploadedMedia] = useState<
    Array<{ url: string; alt: string }>
  >([]);
  const [autoFormattingFlights, setAutoFormattingFlights] = useState(false);
  const [syncingRouteTable, setSyncingRouteTable] = useState(false);
  const [routeOrigin, setRouteOrigin] = useState("BKK");
  const [routeDest, setRouteDest] = useState("");
  const [routeManuallyEdited, setRouteManuallyEdited] = useState(false);
  const [openRouteDropdown, setOpenRouteDropdown] = useState<"origin" | "dest" | null>(null);
  const [pendingUploadCaption, setPendingUploadCaption] = useState("");
  const [showHtmlBox, setShowHtmlBox] = useState(false);
  const [htmlDraftText, setHtmlDraftText] = useState("");
  const [showScanBox, setShowScanBox] = useState(false);
  const [scanOrigin, setScanOrigin] = useState("BKK");
  const [scanDest, setScanDest] = useState("TYO");
  const [scanTripType, setScanTripType] = useState<"one_way" | "round_trip">("one_way");
  const [scanReturnDate, setScanReturnDate] = useState("");
  const [scanLabel, setScanLabel] = useState("");
  const [editorInputMode, setEditorInputMode] = useState<"code" | "live">("code");
  const liveEditorRef = useRef<HTMLDivElement | null>(null);
  const MAX_HISTORY = 20;
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const liveHydratedForRef = useRef<string | null>(null);
  const lastHistoryDraftIdRef = useRef<string>(form.id || "new");
  const lastCommittedMdRef = useRef<string>(form.content_markdown || "");
  const suppressHistoryRef = useRef<boolean>(false);
  const historyDebounceRef = useRef<number | null>(null);

  const pushUndoSnapshot = useCallback((snapshot?: string) => {
    const val = snapshot !== undefined ? snapshot : formRef.current.content_markdown || "";
    setUndoStack((prev) => {
      if (prev.length > 0 && prev[prev.length - 1] === val) return prev;
      const next = [...prev, val];
      return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next;
    });
    setRedoStack([]);
  }, []);

  const applyMarkdownWithSync = useCallback(
    (nextMd: string, pushSnapshot = true) => {
      const prevMd = formRef.current.content_markdown || "";
      if (pushSnapshot && prevMd !== nextMd) {
        pushUndoSnapshot(prevMd);
      }
      suppressHistoryRef.current = true;
      lastCommittedMdRef.current = nextMd;
      setForm((p) => ({ ...p, content_markdown: nextMd }));
      if (editorInputMode === "live" && liveEditorRef.current) {
        try {
          liveEditorRef.current.innerHTML = markdownToEditableHtml(nextMd);
          liveHydratedForRef.current = nextMd;
        } catch {
          // Keep existing DOM if markdown conversion fails
        }
      }
      window.setTimeout(() => {
        suppressHistoryRef.current = false;
      }, 0);
    },
    [editorInputMode, pushUndoSnapshot]
  );

  const safeSyncFromLiveEditor = useCallback(
    (rawHtml: string, options?: { isBlurOrToggle?: boolean }): string => {
      const prevMd = formRef.current.content_markdown || "";
      let synced = "";
      try {
        synced = htmlToCleanMarkdown(rawHtml);
      } catch {
        setBannerMsg({
          type: "err",
          text: "ระบบแปลงเนื้อหาจากโหมด Live ไม่สำเร็จ จึงคงเนื้อหาเดิมไว้เพื่อป้องกันข้อมูลหาย",
        });
        return prevMd;
      }

      const trimmedPrev = prevMd.trim();
      const trimmedNext = (synced || "").trim();
      if (trimmedPrev.length > 0 && trimmedNext.length === 0) {
        // Guard against accidental wipe when Live div was unhydrated/blank on blur or mode toggle
        if (options?.isBlurOrToggle || !liveHydratedForRef.current) {
          setBannerMsg({
            type: "err",
            text: "ตรวจพบเนื้อหาว่างเปล่าในโหมด Live จึงคงเนื้อหาเดิมไว้เพื่อป้องกันข้อมูลหาย",
          });
          return prevMd;
        }
      }
      return synced;
    },
    []
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const target = prev[prev.length - 1];
      const current = formRef.current.content_markdown || "";
      setRedoStack((rPrev) => {
        const nextR = [...rPrev, current];
        return nextR.length > MAX_HISTORY ? nextR.slice(nextR.length - MAX_HISTORY) : nextR;
      });
      suppressHistoryRef.current = true;
      lastCommittedMdRef.current = target;
      setForm((p) => ({ ...p, content_markdown: target }));
      if (editorInputMode === "live" && liveEditorRef.current) {
        try {
          liveEditorRef.current.innerHTML = markdownToEditableHtml(target);
          liveHydratedForRef.current = target;
        } catch {
          // Ignore
        }
      }
      window.setTimeout(() => {
        suppressHistoryRef.current = false;
      }, 0);
      return prev.slice(0, -1);
    });
  }, [editorInputMode]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const target = prev[prev.length - 1];
      const current = formRef.current.content_markdown || "";
      setUndoStack((uPrev) => {
        const nextU = [...uPrev, current];
        return nextU.length > MAX_HISTORY ? nextU.slice(nextU.length - MAX_HISTORY) : nextU;
      });
      suppressHistoryRef.current = true;
      lastCommittedMdRef.current = target;
      setForm((p) => ({ ...p, content_markdown: target }));
      if (editorInputMode === "live" && liveEditorRef.current) {
        try {
          liveEditorRef.current.innerHTML = markdownToEditableHtml(target);
          liveHydratedForRef.current = target;
        } catch {
          // Ignore
        }
      }
      window.setTimeout(() => {
        suppressHistoryRef.current = false;
      }, 0);
      return prev.slice(0, -1);
    });
  }, [editorInputMode]);

  // Reset history cleanly when switching active draft
  useEffect(() => {
    const activeKey = form.id || "new";
    if (lastHistoryDraftIdRef.current !== activeKey) {
      lastHistoryDraftIdRef.current = activeKey;
      setUndoStack([]);
      setRedoStack([]);
      lastCommittedMdRef.current = form.content_markdown || "";
      liveHydratedForRef.current = null;
    }
  }, [form.id, form.content_markdown]);

  // Debounced history capture for typing edits
  useEffect(() => {
    if (suppressHistoryRef.current) return;
    const currentMd = form.content_markdown || "";
    if (currentMd === lastCommittedMdRef.current) return;
    const prevSnapshot = lastCommittedMdRef.current;
    if (historyDebounceRef.current) {
      window.clearTimeout(historyDebounceRef.current);
    }
    historyDebounceRef.current = window.setTimeout(() => {
      pushUndoSnapshot(prevSnapshot);
      lastCommittedMdRef.current = currentMd;
      historyDebounceRef.current = null;
    }, 600);
    return () => {
      if (historyDebounceRef.current) {
        window.clearTimeout(historyDebounceRef.current);
        historyDebounceRef.current = null;
      }
    };
  }, [form.content_markdown, pushUndoSnapshot]);

  // Re-hydrate contentEditable Live div whenever returning from Preview or entering Live mode
  useEffect(() => {
    if (editorInputMode !== "live" || viewMode === "preview") {
      liveHydratedForRef.current = null;
      return;
    }
    const el = liveEditorRef.current;
    if (!el) return;
    const md = form.content_markdown || "";
    const elLooksEmpty = !el.innerHTML || el.innerHTML === "<br>";
    if (liveHydratedForRef.current === null || (elLooksEmpty && md.trim().length > 0)) {
      try {
        el.innerHTML = markdownToEditableHtml(md);
        liveHydratedForRef.current = md;
      } catch {
        setBannerMsg({
          type: "err",
          text: "ไม่สามารถแสดงผลในโหมด Live ได้ กรุณาแก้ไขต่อในโหมดโค้ด (ข้อมูลเดิมยังอยู่ครบ)",
        });
      }
    }
  }, [editorInputMode, viewMode, form.content_markdown]);

  // Interactive 16:9 Cover Image Cropper state
  const [showCoverCropper, setShowCoverCropper] = useState(false);
  const [cropperSourceUrl, setCropperSourceUrl] = useState("");
  const [cropperZoom, setCropperZoom] = useState(1);
  const [cropperOffset, setCropperOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [cropperNaturalSize, setCropperNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [cropperSaving, setCropperSaving] = useState(false);
  const [cropperError, setCropperError] = useState<string | null>(null);
  const cropperContainerRef = useRef<HTMLDivElement | null>(null);
  const cropperImgRef = useRef<HTMLImageElement | null>(null);
  const cropperDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const aiH2Sections = useMemo(
    () => extractMarkdownH2Sections(form.content_markdown),
    [form.content_markdown]
  );

  useEffect(() => {
    if (aiSelectedH2Idx >= aiH2Sections.length && aiH2Sections.length > 0) {
      setAiSelectedH2Idx(0);
    }
  }, [aiH2Sections.length, aiSelectedH2Idx]);

  useEffect(() => {
    if (!showAiAssist && !showAiPreviewModal) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        if (showAiPreviewModal) {
          setShowAiPreviewModal(false);
        } else {
          setShowAiAssist(false);
          setBatchImagePreviews([]);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showAiAssist, showAiPreviewModal]);

  const handleAiRewrite = async (overrideInstruction?: string) => {
    const promptToSend = (overrideInstruction ?? aiInstruction).trim();
    if (!form.content_markdown.trim()) {
      setBannerMsg({ type: "err", text: "กรุณามีเนื้อหาบทความก่อนสั่ง AI รีไรท์" });
      return;
    }
    if (!promptToSend) {
      setBannerMsg({ type: "err", text: "กรุณาพิมพ์คำสั่งหรือกดเลือกคำสั่งด่วนก่อนส่งให้ AI" });
      return;
    }

    const activeScope: "full" | "section" =
      aiScope === "section" && aiH2Sections.length > 0 ? "section" : "full";
    const targetSec = activeScope === "section" ? aiH2Sections[aiSelectedH2Idx] || aiH2Sections[0] : null;
    const sectionIdx = targetSec ? targetSec.index : 0;

    setAiRunning("rewrite");
    setAiMissingKeyError(null);
    setAiDrawerError(null);
    setBannerMsg(null);
    const turnId = `u-${Date.now()}`;
    const historySnapshot = aiChatMessages.map((m) => ({ role: m.role, text: m.text }));
    setAiChatMessages((prev) => [...prev, { id: turnId, role: "user", text: promptToSend }]);

    try {
      const resp = await fetch("/api/admin/posts/ai-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "rewrite",
          h1: form.h1,
          meta_title: form.meta_title,
          meta_description: form.meta_description,
          og_title: form.og_title,
          og_description: form.og_description,
          content_markdown: normalizeHtmlTableFragments(form.content_markdown || ""),
          instruction: promptToSend,
          scope: activeScope,
          sectionHeading: targetSec?.headingLine || "",
          sectionMarkdown: targetSec?.fullSection || "",
          history: historySnapshot,
          useGrounding: aiUseGrounding,
          lang: form.lang,
          origin: form.cta_origin,
          dest: form.cta_dest,
        }),
      });
      const json = (await resp.json()) as {
        scope?: "full" | "section";
        sectionHeading?: string;
        h1?: string;
        meta_title?: string;
        meta_description?: string;
        og_title?: string;
        og_description?: string;
        content_markdown?: string;
        assistantNote?: string;
        sources?: Array<{ title: string; url: string }>;
        groundingUsed?: boolean;
        model?: string;
        missingApiKey?: boolean;
        error?: string;
      };
      if (json.missingApiKey || resp.status === 422) {
        const msg =
          json.error ||
          "ยังไม่ได้ตั้งค่า GEMINI_API_KEY บน Cloudflare Workers หรือ .env.local กรุณาตั้งค่า Secret ก่อนใช้งาน";
        setAiMissingKeyError(msg);
        setAiDrawerError(null);
        return;
      }
      if (!resp.ok || !json.content_markdown) {
        const errMsg = json.error || `AI รีไรท์ไม่สำเร็จ (HTTP ${resp.status})`;
        setAiDrawerError(errMsg);
        setBannerMsg({ type: "err", text: errMsg });
        return;
      }

      const sources = Array.isArray(json.sources) ? json.sources : [];
      const assistantNote =
        json.assistantNote ||
        (activeScope === "section"
          ? `ปรับแก้เฉพาะหัวข้อ "${targetSec?.title || ""}" เรียบร้อย — ตรวจสอบตัวอย่างแล้วกดนำไปใช้ได้เลย`
          : "ปรับแก้บทความทั้งฉบับเรียบร้อย — ตรวจสอบตัวอย่างแล้วกดนำไปใช้ได้เลย");

      setAiChatMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: assistantNote,
          groundingUsed: Boolean(json.groundingUsed),
          sourceCount: sources.length,
        },
      ]);
      setAiPendingProposal({
        scope: activeScope,
        sectionIndex: sectionIdx,
        sectionHeading: targetSec?.headingLine || "",
        proposedH1: json.h1 || form.h1,
        proposedMetaTitle: json.meta_title || form.meta_title,
        proposedMetaDesc: json.meta_description || form.meta_description,
        proposedOgTitle: json.og_title || form.og_title,
        proposedOgDesc: json.og_description || form.og_description,
        proposedMarkdown: json.content_markdown,
        assistantNote,
        groundingUsed: Boolean(json.groundingUsed),
        model: json.model || "gemini",
        sources,
      });
      setAiPreviewVersion("new");
      if (!overrideInstruction) {
        setAiInstruction("");
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "AI รีไรท์ไม่สำเร็จ";
      setAiDrawerError(errMsg);
      setBannerMsg({ type: "err", text: errMsg });
    } finally {
      setAiRunning(null);
    }
  };

  const handleApplyAiProposal = () => {
    if (!aiPendingProposal) return;
    const nextMarkdown =
      aiPendingProposal.scope === "section"
        ? replaceMarkdownH2Section(
            form.content_markdown,
            aiPendingProposal.sectionIndex,
            aiPendingProposal.proposedMarkdown
          )
        : aiPendingProposal.proposedMarkdown;

    const existingNorms = new Set(
      form.references_json
        .map((r) => (r.url || "").trim().replace(/\/+$/, "").toLowerCase())
        .filter(Boolean)
    );
    const addedRefs: BlogReferenceItem[] = [];
    for (const src of aiPendingProposal.sources) {
      const cleanUrl = (src.url || "").trim();
      const norm = cleanUrl.replace(/\/+$/, "").toLowerCase();
      if (!cleanUrl || existingNorms.has(norm)) continue;
      existingNorms.add(norm);
      addedRefs.push({ title: src.title || cleanUrl, url: cleanUrl });
    }

    setForm((prev) => ({
      ...prev,
      h1: aiPendingProposal.scope === "full" ? aiPendingProposal.proposedH1 || prev.h1 : prev.h1,
      meta_title:
        aiPendingProposal.scope === "full"
          ? aiPendingProposal.proposedMetaTitle || prev.meta_title
          : prev.meta_title,
      meta_description:
        aiPendingProposal.scope === "full"
          ? aiPendingProposal.proposedMetaDesc || prev.meta_description
          : prev.meta_description,
      og_title:
        aiPendingProposal.scope === "full"
          ? aiPendingProposal.proposedOgTitle || prev.og_title
          : prev.og_title,
      og_description:
        aiPendingProposal.scope === "full"
          ? aiPendingProposal.proposedOgDesc || prev.og_description
          : prev.og_description,
      content_markdown: nextMarkdown,
      references_json:
        addedRefs.length > 0 ? [...prev.references_json, ...addedRefs] : prev.references_json,
    }));

    setAiPendingProposal(null);
    setShowAiPreviewModal(false);
    setBannerMsg({
      type: "ok",
      text:
        addedRefs.length > 0
          ? `นำเนื้อหาฉบับปรับปรุงลงใน Editor และเพิ่มแหล่งอ้างอิงใหม่ ${addedRefs.length} รายการเข้า References แล้ว`
          : "นำเนื้อหาฉบับปรับปรุงลงใน Editor เรียบร้อยแล้ว ตรวจทานและกดบันทึก/Publish ได้เลย",
    });
  };

  const [generatingMetaDesc, setGeneratingMetaDesc] = useState(false);
  const [syncingSheets, setSyncingSheets] = useState(false);

  const handleSyncFromSheets = async () => {
    if (syncingSheets) return;
    setSyncingSheets(true);
    setBannerMsg(null);
    try {
      const resp = await adminFetch("/api/admin/blog/sync-sheets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const json = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        fetched?: number;
        created?: number;
        skipped?: number;
        failed?: number;
        error?: string;
      };
      if (resp.status === 401) {
        setBannerMsg({ type: "err", text: formatAdminUnauthorizedMsg });
        return;
      }
      if (!resp.ok || !json.ok) {
        setBannerMsg({
          type: "err",
          text: json.error || `Sync from Sheets ไม่สำเร็จ (HTTP ${resp.status})`,
        });
        return;
      }
      await loadPosts();
      setBannerMsg({
        type: (json.failed || 0) > 0 ? "err" : "ok",
        text: `Sync from Sheets สำเร็จ: ดึง ${json.fetched ?? 0} | สร้างใหม่ ${json.created ?? 0} | ข้าม(ซ้ำ) ${json.skipped ?? 0} | ล้มเหลว ${json.failed ?? 0}`,
      });
    } catch (err) {
      setBannerMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Sync from Sheets ไม่สำเร็จ",
      });
    } finally {
      setSyncingSheets(false);
    }
  };

  const handleAutoDraftMetaDesc = async () => {
    setGeneratingMetaDesc(true);
    setBannerMsg(null);
    try {
      const resp = await adminFetch("/api/admin/posts/ai-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "meta_desc_draft",
          h1: form.h1,
          slug: form.slug,
          content_markdown: form.content_markdown,
          lang: form.lang,
        }),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        meta_description?: string;
        error?: string;
      };
      if (resp.status === 401) {
        setBannerMsg({ type: "err", text: formatAdminUnauthorizedMsg });
        return;
      }
      if (!resp.ok || !json.meta_description) {
        setBannerMsg({
          type: "err",
          text: json.error || `AI ร่าง Meta Description ไม่สำเร็จ (HTTP ${resp.status})`,
        });
        return;
      }
      setForm((prev) => ({
        ...prev,
        meta_description: json.meta_description!,
      }));
      setBannerMsg({
        type: "ok",
        text: `ร่าง Meta Description เรียบร้อยแล้ว (${json.meta_description.trim().length}/160 ตัวอักษร)`,
      });
    } catch (err) {
      setBannerMsg({
        type: "err",
        text: err instanceof Error ? err.message : "AI ร่าง Meta Description ไม่สำเร็จ",
      });
    } finally {
      setGeneratingMetaDesc(false);
    }
  };

  const handleAutoDraftOg = async (target: "og_title" | "og_description" | "both" = "both") => {
    setGeneratingOgDraft(true);
    setBannerMsg(null);
    try {
      const resp = await fetch("/api/admin/posts/ai-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "og_draft",
          h1: form.h1,
          meta_title: form.meta_title,
          meta_description: form.meta_description,
          content_markdown: normalizeHtmlTableFragments(form.content_markdown || ""),
          lang: form.lang,
          origin: form.cta_origin,
          dest: form.cta_dest,
        }),
      });
      const json = (await resp.json()) as {
        og_title?: string;
        og_description?: string;
        error?: string;
      };
      if (!resp.ok || (!json.og_title && !json.og_description)) {
        setBannerMsg({
          type: "err",
          text: json.error || `AI ร่าง OG Metadata ไม่สำเร็จ (HTTP ${resp.status})`,
        });
        return;
      }
      setForm((prev) => ({
        ...prev,
        og_title:
          target === "og_description" && prev.og_title.trim()
            ? prev.og_title
            : json.og_title || prev.og_title,
        og_description:
          target === "og_title" && prev.og_description.trim()
            ? prev.og_description
            : json.og_description || prev.og_description,
      }));
      setBannerMsg({
        type: "ok",
        text: "ร่าง OG Title / OG Description แยกเฉพาะสำหรับ Social Share เรียบร้อยแล้ว",
      });
    } catch (err) {
      setBannerMsg({
        type: "err",
        text: err instanceof Error ? err.message : "AI ร่าง OG Metadata ไม่สำเร็จ",
      });
    } finally {
      setGeneratingOgDraft(false);
    }
  };

  const handleGenerateImagePrompt = async () => {
    setAiRunning("image_prompt");
    setAiDrawerError(null);
    setAiMissingKeyError(null);
    setBannerMsg(null);
    try {
      const resp = await fetch("/api/admin/posts/ai-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "image_prompt",
          h1: form.h1,
          content_markdown: normalizeHtmlTableFragments(form.content_markdown || ""),
          instruction: aiInstruction.trim(),
        }),
      });
      const json = (await resp.json()) as {
        imagePrompt?: string;
        altText?: string;
        missingApiKey?: boolean;
        error?: string;
      };
      if (json.missingApiKey || resp.status === 422) {
        setAiMissingKeyError(json.error || "ยังไม่ได้ตั้งค่า GEMINI_API_KEY");
        return;
      }
      if (!resp.ok || !json.imagePrompt) {
        const errMsg = json.error || `สร้าง Prompt รูปไม่สำเร็จ (HTTP ${resp.status})`;
        setAiDrawerError(errMsg);
        setBannerMsg({ type: "err", text: errMsg });
        return;
      }
      setGeneratedImgPrompt({
        imagePrompt: json.imagePrompt,
        altText: json.altText || form.cover_image_alt,
      });
      setBannerMsg({
        type: "ok",
        text: "สร้าง Prompt รูป 16:9 สำหรับ Gemini เรียบร้อยแล้ว กดคัดลอกไปวางได้เลย",
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "สร้าง Prompt ไม่สำเร็จ";
      setAiDrawerError(errMsg);
      setBannerMsg({ type: "err", text: errMsg });
    } finally {
      setAiRunning(null);
    }
  };

  const syncCoverImageToPostAndFb = async (
    newCoverUrl: string,
    newCoverAlt?: string,
    customBannerText?: string
  ) => {
    const cleanUrl = newCoverUrl.trim();
    const cleanAlt = (newCoverAlt || form.cover_image_alt || form.h1 || "").trim();
    if (!cleanUrl) return;

    setForm((prev) => ({
      ...prev,
      cover_image_url: cleanUrl,
      cover_image_alt: cleanAlt || prev.cover_image_alt,
    }));
    setUploadTarget("cover");
    setFbImageUrlPreview(cleanUrl);

    let persistedPost = false;
    let syncedFbQueue = false;

    if (form.id) {
      try {
        const patchResp = await fetch(`/api/admin/posts/${form.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cover_image_url: cleanUrl,
            ...(cleanAlt ? { cover_image_alt: cleanAlt } : {}),
          }),
        });
        if (patchResp.ok) {
          persistedPost = true;
          void loadPosts();
        }
      } catch {
        // Keep local form updated even if background auto-sync fails
      }

      const queuedFb = fbQueueByPostId[form.id];
      if (
        queuedFb &&
        (queuedFb.status === "approved" || queuedFb.status === "pending_review") &&
        !/\.svg(\?|$)/i.test(cleanUrl)
      ) {
        try {
          const fbSyncResp = await fetch("/api/admin/social/blog-queue", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "update",
              queueId: queuedFb.id,
              blogPostId: form.id,
              slug: form.slug || queuedFb.share_code,
              title: form.h1 || queuedFb.title,
              lang: form.lang,
              imageUrl: cleanUrl,
              captionText: queuedFb.caption_text,
              firstCommentText: queuedFb.first_comment_text,
              scheduledForIso: queuedFb.scheduled_for || queuedFb.dep_date || undefined,
            }),
          });
          if (fbSyncResp.ok) {
            syncedFbQueue = true;
            void refreshFbQueueStatus();
          }
        } catch {
          // Non-fatal
        }
      }
    }

    const syncSuffix = persistedPost
      ? syncedFbQueue
        ? " (ซิงก์ลงบทความและคิว Facebook อัตโนมัติแล้ว)"
        : " (บันทึกรูปปกลงบทความและ OG อัตโนมัติแล้ว)"
      : " (กดบันทึกเพื่ออัปเดตบทความ)";
    setBannerMsg({
      type: "ok",
      text: `${customBannerText || "อัปเดตรูปปกเรียบร้อยแล้ว"}${syncSuffix}`,
    });
  };

  const getCropperDrawMetrics = useCallback(
    (zoomVal: number, natSize: { w: number; h: number } | null) => {
      const boxW = cropperContainerRef.current?.clientWidth || 640;
      const boxH = boxW * (9 / 16);
      if (!natSize || natSize.w <= 0 || natSize.h <= 0) {
        return { boxW, boxH, drawW: boxW, drawH: boxH, maxX: 0, maxY: 0 };
      }
      const baseScale = Math.max(boxW / natSize.w, boxH / natSize.h);
      const drawW = natSize.w * baseScale * zoomVal;
      const drawH = natSize.h * baseScale * zoomVal;
      const maxX = Math.max(0, (drawW - boxW) / 2);
      const maxY = Math.max(0, (drawH - boxH) / 2);
      return { boxW, boxH, drawW, drawH, maxX, maxY };
    },
    []
  );

  const clampCropperOffset = useCallback(
    (next: { x: number; y: number }, zoomVal: number, natSize: { w: number; h: number } | null) => {
      const { maxX, maxY } = getCropperDrawMetrics(zoomVal, natSize);
      return {
        x: Math.max(-maxX, Math.min(maxX, next.x)),
        y: Math.max(-maxY, Math.min(maxY, next.y)),
      };
    },
    [getCropperDrawMetrics]
  );

  const openCoverCropper = () => {
    const raw = (form.cover_image_url || "").trim();
    if (!raw) return;
    const proxied =
      /^https?:\/\//i.test(raw)
        ? `/api/admin/media?proxyUrl=${encodeURIComponent(raw)}`
        : raw;
    setCropperSourceUrl(proxied);
    setCropperZoom(1);
    setCropperOffset({ x: 0, y: 0 });
    setCropperNaturalSize(null);
    setCropperError(null);
    setShowCoverCropper(true);
  };

  const handleConfirmCoverCrop = async () => {
    const imgEl = cropperImgRef.current;
    if (!imgEl || !cropperNaturalSize) {
      setCropperError("รูปภาพยังโหลดไม่เสร็จ กรุณารอสักครู่");
      return;
    }

    setCropperSaving(true);
    setCropperError(null);
    try {
      const targetW = 1200;
      const targetH = 675;
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D context unavailable");

      const { boxW, drawW, drawH, maxX, maxY } = getCropperDrawMetrics(
        cropperZoom,
        cropperNaturalSize
      );
      const clampedX = Math.max(-maxX, Math.min(maxX, cropperOffset.x));
      const clampedY = Math.max(-maxY, Math.min(maxY, cropperOffset.y));

      const scaleToCanvas = targetW / (boxW || 640);
      const canvasDrawW = drawW * scaleToCanvas;
      const canvasDrawH = drawH * scaleToCanvas;
      const dx = (targetW - canvasDrawW) / 2 + clampedX * scaleToCanvas;
      const dy = (targetH - canvasDrawH) / 2 + clampedY * scaleToCanvas;

      ctx.drawImage(imgEl, dx, dy, canvasDrawW, canvasDrawH);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.92)
      );
      if (!blob) throw new Error("ไม่สามารถสร้างไฟล์ภาพจาก Canvas ได้");

      const cleanPrefix = buildCleanSeoImageSlug(
        form.cta_origin,
        form.cta_dest,
        form.slug || "blog-cover"
      );
      const croppedFile = new File([blob], `${cleanPrefix}-cover-16x9.jpg`, {
        type: "image/jpeg",
      });
      const fd = new FormData();
      fd.append("file", croppedFile);
      fd.append("slug", `${cleanPrefix}-cover`);
      fd.append("alt", form.cover_image_alt || form.h1 || "FareTarget cover");

      const uploadResp = await fetch("/api/admin/media", { method: "POST", body: fd });
      const uploadJson = (await uploadResp.json()) as { url?: string; error?: string };
      if (!uploadResp.ok || !uploadJson.url) {
        throw new Error(uploadJson.error || `อัปโหลดรูปปกไม่สำเร็จ (HTTP ${uploadResp.status})`);
      }

      setForm((prev) => ({ ...prev, cover_focus: "center" }));
      await syncCoverImageToPostAndFb(
        uploadJson.url,
        form.cover_image_alt || undefined,
        "ครอปและอัปเดตรูปปก (16:9) เรียบร้อยแล้ว"
      );
      setShowCoverCropper(false);
    } catch (err) {
      setCropperError(err instanceof Error ? err.message : "ครอปและอัปเดตรูปปกไม่สำเร็จ");
    } finally {
      setCropperSaving(false);
    }
  };

  const handleRegenerateCoverApi = async () => {
    const promptToUse = generatedImgPrompt?.imagePrompt || aiInstruction.trim() || form.h1;
    setAiRunning("generate_cover");
    setAiDrawerError(null);
    setBannerMsg(null);
    try {
      const resp = await fetch("/api/admin/posts/ai-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_cover",
          prompt: promptToUse,
          slug: form.slug || "blog-cover",
          h1: form.h1,
        }),
      });
      const json = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !json.url) {
        const errMsg = json.error || `สร้างรูปปกอัตโนมัติไม่สำเร็จ (HTTP ${resp.status})`;
        setAiDrawerError(errMsg);
        setBannerMsg({ type: "err", text: errMsg });
        return;
      }
      let finalCoverUrl = json.url!;
      const postLang = form.lang === "en" ? "en" : form.lang === "de" ? "de" : "th";
      const cleanPrefix = buildCleanSeoImageSlug(form.cta_origin, form.cta_dest, form.slug || "blog-cover");
      const firstBarPrice =
        form.infographic_json?.bars && form.infographic_json.bars.length > 0
          ? Number(form.infographic_json.bars[0].priceThb || 0)
          : null;
      const cleanAlt = sanitizeVisualCopy(
        form.cover_image_alt || generatedImgPrompt?.altText || form.h1,
        postLang
      );

      try {
        const brandedBlob = await renderBlogCoverToPngBlob({
          h1: form.h1 || "FareTarget Travel Guide",
          category: form.category,
          lang: postLang,
          ctaOrigin: form.cta_origin,
          ctaDest: form.cta_dest,
          priceHintThb: firstBarPrice && firstBarPrice > 0 ? firstBarPrice : null,
          backgroundImageUrl: json.url!,
        });
        const brandedFile = new File([brandedBlob], `${cleanPrefix}-cover.png`, {
          type: "image/png",
        });
        const fd = new FormData();
        fd.append("file", brandedFile);
        fd.append("slug", `${cleanPrefix}-cover`);
        fd.append("alt", cleanAlt);
        const brandedResp = await fetch("/api/admin/media", { method: "POST", body: fd });
        const brandedJson = (await brandedResp.json()) as { url?: string };
        if (brandedResp.ok && brandedJson.url) {
          finalCoverUrl = brandedJson.url;
        }
      } catch {
        // Fallback cleanly to raw generated URL if canvas overlay fails
      }

      await syncCoverImageToPostAndFb(
        finalCoverUrl,
        cleanAlt,
        "สร้างรูปปกแบรนด์ FareTarget (1200×630) และตั้งเป็นรูปปกเรียบร้อยแล้ว"
      );
    } catch (err) {
      setBannerMsg({ type: "err", text: err instanceof Error ? err.message : "สร้างรูปปกไม่สำเร็จ" });
    } finally {
      setAiRunning(null);
    }
  };

  const uploadPreviewDataUrlToMedia = async (
    dataUrl: string,
    altText: string,
    suffix = "ai"
  ): Promise<string> => {
    const blobResp = await fetch(dataUrl);
    const blob = await blobResp.blob();
    const ext = blob.type === "image/jpeg" ? "jpg" : blob.type === "image/webp" ? "webp" : "png";
    const cleanPrefix = buildCleanSeoImageSlug(
      form.cta_origin,
      form.cta_dest,
      form.slug || "blog-image"
    );
    const file = new File([blob], `${cleanPrefix}-${suffix}.${ext}`, {
      type: blob.type || "image/png",
    });
    const fd = new FormData();
    fd.append("file", file);
    fd.append("slug", `${cleanPrefix}-${suffix}`);
    fd.append("alt", altText || form.h1 || "FareTarget travel image");

    const upResp = await fetch("/api/admin/media", { method: "POST", body: fd });
    const upJson = (await upResp.json()) as { url?: string; error?: string };
    if (!upResp.ok || !upJson.url) {
      throw new Error(upJson.error || `อัปโหลดรูปไม่สำเร็จ (HTTP ${upResp.status})`);
    }
    return upJson.url;
  };

  const insertImageMarkdownAtHeading = (
    markdown: string,
    imageUrl: string,
    altText: string,
    targetHeading?: string
  ): string => {
    const cleanAlt = (altText || form.h1 || "FareTarget image").replace(/[\[\]\r\n]+/g, " ").trim();
    const snippet = `\n![${cleanAlt}](${imageUrl})\n`;
    const cleanTarget = (targetHeading || "").trim();
    if (cleanTarget && cleanTarget.toLowerCase() !== "cover") {
      const lines = markdown.split(/\r?\n/);
      const normTarget = cleanTarget.replace(/^#{1,6}\s+/, "").trim().toLowerCase();
      const idx = lines.findIndex((ln) => {
        const m = /^#{2,3}\s+(.+)$/.exec(ln.trim());
        if (!m) return false;
        const h = m[1].trim().toLowerCase();
        return h === normTarget || h.includes(normTarget) || normTarget.includes(h);
      });
      if (idx >= 0) {
        const insertAt = idx + 1;
        lines.splice(insertAt, 0, "", `![${cleanAlt}](${imageUrl})`);
        return lines.join("\n");
      }
    }
    return `${markdown.trimEnd()}\n${snippet}`;
  };

  const handleBatchAutoPrompts = async () => {
    setAiRunning("batch_image_prompts");
    setAiDrawerError(null);
    setBannerMsg(null);
    try {
      const resp = await fetch("/api/admin/posts/ai-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "batch_image_prompts",
          h1: form.h1,
          content_markdown: normalizeHtmlTableFragments(form.content_markdown || ""),
          instruction: aiInstruction.trim(),
          lang: form.lang,
        }),
      });
      const json = (await resp.json()) as {
        prompts?: Array<{ imagePrompt: string; altText: string; targetHeading: string }>;
        missingApiKey?: boolean;
        error?: string;
      };
      if (json.missingApiKey || resp.status === 422) {
        setAiMissingKeyError(json.error || "ยังไม่ได้ตั้งค่า GEMINI_API_KEY");
        return;
      }
      if (!resp.ok || !Array.isArray(json.prompts) || json.prompts.length === 0) {
        const errMsg = json.error || `คิด Prompt 4 รูปไม่สำเร็จ (HTTP ${resp.status})`;
        setAiDrawerError(errMsg);
        setBannerMsg({ type: "err", text: errMsg });
        return;
      }
      setBatchImageSlots(
        json.prompts.slice(0, 4).map((p, idx) => ({
          id: `slot-${Date.now()}-${idx}`,
          prompt: p.imagePrompt,
          altText: p.altText || form.h1,
          targetHeading: p.targetHeading || (idx === 0 ? "Cover" : ""),
        }))
      );
      setBannerMsg({
        type: "ok",
        text: `AI คิด Prompt ${json.prompts.length} รูปจากบทความเรียบร้อยแล้ว ปรับแก้หรือกด "เจนรูปทั้งหมด" ได้เลย`,
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "คิด Prompt ไม่สำเร็จ";
      setAiDrawerError(errMsg);
      setBannerMsg({ type: "err", text: errMsg });
    } finally {
      setAiRunning(null);
    }
  };

  const handleBatchGenerateImages = async () => {
    const validSlots = batchImageSlots.filter((s) => s.prompt.trim().length > 0).slice(0, 4);
    if (validSlots.length === 0) {
      setAiDrawerError("กรุณากรอก Prompt อย่างน้อย 1 รูป หรือกดให้ AI คิด Prompt จากบทความก่อน");
      return;
    }

    setAiRunning("batch_generate");
    setAiDrawerError(null);
    setBannerMsg(null);
    setBatchImagePreviews([]);
    setBatchGenProgress({ current: 0, total: validSlots.length });

    try {
      for (let i = 0; i < validSlots.length; i++) {
        const slot = validSlots[i];
        setBatchGenProgress({ current: i + 1, total: validSlots.length });
        const resp = await fetch("/api/admin/posts/ai-assist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "generate_cover",
            previewOnly: true,
            aspectRatio: batchAspectRatio,
            prompt: slot.prompt.trim(),
            slug: form.slug || "blog-cover",
            h1: form.h1,
          }),
        });
        const json = (await resp.json()) as {
          dataUrl?: string;
          mimeType?: string;
          error?: string;
        };
        if (!resp.ok || !json.dataUrl) {
          setAiDrawerError(
            json.error || `เจนรูปที่ ${i + 1}/${validSlots.length} ไม่สำเร็จ (HTTP ${resp.status})`
          );
          continue;
        }
        let finalDataUrl = json.dataUrl;
        let finalMimeType = json.mimeType || "image/png";
        if (batchAspectRatio === "16:9") {
          const cropped = await cropDataUrlTo16x9(json.dataUrl);
          finalDataUrl = cropped.dataUrl;
          finalMimeType = cropped.mimeType;
        }
        setBatchImagePreviews((prev) => [
          ...prev,
          {
            id: `prev-${Date.now()}-${i}`,
            prompt: slot.prompt.trim(),
            altText: slot.altText.trim() || form.h1 || "FareTarget travel image",
            targetHeading: slot.targetHeading.trim(),
            dataUrl: finalDataUrl,
            mimeType: finalMimeType,
            aspectRatio: batchAspectRatio,
            selected: true,
            actionState: "idle",
          },
        ]);
      }
    } catch (err) {
      setAiDrawerError(err instanceof Error ? err.message : "เจนรูปไม่สำเร็จ");
    } finally {
      setBatchGenProgress(null);
      setAiRunning(null);
    }
  };

  const handleSelectPreviewAsCover = async (previewId: string) => {
    const item = batchImagePreviews.find((p) => p.id === previewId);
    if (!item) return;

    setBatchImagePreviews((prev) =>
      prev.map((p) => (p.id === previewId ? { ...p, actionState: "uploading" } : p))
    );
    setAiDrawerError(null);
    try {
      const uploadedUrl =
        item.uploadedUrl ||
        (await uploadPreviewDataUrlToMedia(item.dataUrl, item.altText, "cover"));

      await syncCoverImageToPostAndFb(
        uploadedUrl,
        item.altText,
        "อัปโหลดและตั้งเป็นรูปปก (Blog + OG + FB) เรียบร้อยแล้ว"
      );

      setBatchImagePreviews((prev) =>
        prev.map((p) =>
          p.id === previewId
            ? { ...p, uploadedUrl, actionState: "cover_done" }
            : p
        )
      );
    } catch (err) {
      setAiDrawerError(err instanceof Error ? err.message : "อัปโหลดรูปปกไม่สำเร็จ");
      setBatchImagePreviews((prev) =>
        prev.map((p) => (p.id === previewId ? { ...p, actionState: "idle" } : p))
      );
    }
  };

  const handleInsertPreviewIntoBody = async (previewId: string) => {
    const item = batchImagePreviews.find((p) => p.id === previewId);
    if (!item) return;

    setBatchImagePreviews((prev) =>
      prev.map((p) => (p.id === previewId ? { ...p, actionState: "uploading" } : p))
    );
    setAiDrawerError(null);
    try {
      const uploadedUrl =
        item.uploadedUrl ||
        (await uploadPreviewDataUrlToMedia(item.dataUrl, item.altText, "inline"));

      setForm((prev) => ({
        ...prev,
        content_markdown: insertImageMarkdownAtHeading(
          prev.content_markdown,
          uploadedUrl,
          item.altText,
          item.targetHeading
        ),
      }));

      setBatchImagePreviews((prev) =>
        prev.map((p) =>
          p.id === previewId
            ? { ...p, uploadedUrl, actionState: "inserted" }
            : p
        )
      );
      setBannerMsg({
        type: "ok",
        text: `อัปโหลดและแทรกรูปในเนื้อหา${item.targetHeading ? ` (${item.targetHeading})` : ""} เรียบร้อยแล้ว`,
      });
    } catch (err) {
      setAiDrawerError(err instanceof Error ? err.message : "อัปโหลดและแทรกรูปไม่สำเร็จ");
      setBatchImagePreviews((prev) =>
        prev.map((p) => (p.id === previewId ? { ...p, actionState: "idle" } : p))
      );
    }
  };

  const handleInsertAllSelectedPreviews = async () => {
    const targets = batchImagePreviews.filter(
      (p) => p.selected && p.actionState !== "inserted"
    );
    if (targets.length === 0) {
      setAiDrawerError("กรุณาติ๊กเลือกรูปที่ต้องการอัปโหลดและแทรกอย่างน้อย 1 รูป");
      return;
    }

    setBatchUploadingSelected(true);
    setAiDrawerError(null);
    try {
      let nextMarkdown = form.content_markdown;
      const uploadedMap = new Map<string, string>();

      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        setBatchImagePreviews((prev) =>
          prev.map((p) => (p.id === t.id ? { ...p, actionState: "uploading" } : p))
        );
        const url =
          t.uploadedUrl ||
          (await uploadPreviewDataUrlToMedia(t.dataUrl, t.altText, `img${i + 1}`));
        uploadedMap.set(t.id, url);
        nextMarkdown = insertImageMarkdownAtHeading(
          nextMarkdown,
          url,
          t.altText,
          t.targetHeading
        );
      }

      setForm((prev) => ({ ...prev, content_markdown: nextMarkdown }));
      setBatchImagePreviews((prev) =>
        prev.map((p) =>
          uploadedMap.has(p.id)
            ? { ...p, uploadedUrl: uploadedMap.get(p.id), actionState: "inserted" }
            : p
        )
      );
      setBannerMsg({
        type: "ok",
        text: `อัปโหลดและแทรกรูปที่เลือก ${targets.length} รูปลงในเนื้อหาเรียบร้อยแล้ว`,
      });
    } catch (err) {
      setAiDrawerError(err instanceof Error ? err.message : "อัปโหลดรูปที่เลือกไม่สำเร็จ");
    } finally {
      setBatchUploadingSelected(false);
    }
  };

  const loadPosts = useCallback(async () => {
    const resp = await fetch("/api/admin/posts?status=all", {
      cache: "no-store",
      credentials: "include",
    });
    if (resp.status === 401) {
      saveDraftBackupSync(formRef.current);
      setAuthenticated(false);
      return;
    }
    if (!resp.ok) return;
    const json = (await resp.json()) as {
      posts: BlogPost[];
      counts: StatusCounts;
      storageMode: "supabase" | "local_dev";
    };
    const loadedPosts = json.posts || [];
    setPosts(loadedPosts);
    setCounts(json.counts);
    setStorageMode(json.storageMode);

    if (!deepLinkedRef.current && typeof window !== "undefined") {
      deepLinkedRef.current = true;
      const pid = new URLSearchParams(window.location.search).get("postId");
      if (pid) {
        const match = loadedPosts.find((p) => p.id === pid || p.slug === pid);
        if (match) {
          setForm(postToForm(match));
          setStudioMode("editor");
        }
      }
    }

    try {
      const qResp = await fetch("/api/admin/automation/queue?status=queued", {
        cache: "no-store",
      });
      if (qResp.ok) {
        const qJson = (await qResp.json()) as { items?: unknown[] };
        setQueuedCount(Array.isArray(qJson.items) ? qJson.items.length : 0);
      }
    } catch {
      // Non-fatal if queue endpoint unavailable
    }

    try {
      const fbResp = await fetch("/api/admin/social/blog-queue", {
        cache: "no-store",
      });
      if (fbResp.ok) {
        const fbJson = (await fbResp.json()) as {
          statusByBlogPostId?: Record<string, SocialPostQueueItem>;
          fbGraphConfigured?: boolean;
        };
        if (fbJson.statusByBlogPostId) {
          setFbQueueByPostId(fbJson.statusByBlogPostId);
        }
        if (typeof fbJson.fbGraphConfigured === "boolean") {
          setFbGraphConfigured(fbJson.fbGraphConfigured);
        }
      }
    } catch {
      // Non-fatal if social blog-queue endpoint unavailable
    }
  }, []);

  const refreshFbQueueStatus = useCallback(async () => {
    try {
      const fbResp = await fetch("/api/admin/social/blog-queue", { cache: "no-store" });
      if (!fbResp.ok) return;
      const fbJson = (await fbResp.json()) as {
        statusByBlogPostId?: Record<string, SocialPostQueueItem>;
        fbGraphConfigured?: boolean;
      };
      if (fbJson.statusByBlogPostId) {
        setFbQueueByPostId(fbJson.statusByBlogPostId);
      }
      if (typeof fbJson.fbGraphConfigured === "boolean") {
        setFbGraphConfigured(fbJson.fbGraphConfigured);
      }
    } catch {
      // Non-fatal
    }
  }, []);

  const defaultBangkokFutureInput = (): string => {
    const dt = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const parts = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Bangkok",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(dt);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || "00";
    return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
  };

  const formatFbBangkokTime = (iso: string | null | undefined): string => {
    if (!iso) return "";
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return String(iso);
    return (
      new Intl.DateTimeFormat("th-TH", {
        timeZone: "Asia/Bangkok",
        day: "numeric",
        month: "short",
        year: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(dt) + " น."
    );
  };

  const ensureFacebookPngCover = async (target: {
    slug: string;
    h1: string;
    cover_image_url: string;
    lang: "th" | "en" | "de";
    category: BlogPost["category"];
    cta_origin: string;
    cta_dest: string;
    infographic_json: BlogPost["infographic_json"];
  }): Promise<string> => {
    const rawUrl = (target.cover_image_url || "").trim();
    const isSvg = /\.svg(\?|$)/i.test(rawUrl);
    if (rawUrl && !isSvg) {
      return rawUrl;
    }

    setFbCoverConverting(true);
    try {
      const cleanPrefix = buildCleanSeoImageSlug(
        target.cta_origin,
        target.cta_dest,
        target.slug || "blog-fb"
      );
      const firstBarPrice =
        target.infographic_json?.bars && target.infographic_json.bars.length > 0
          ? Number(target.infographic_json.bars[0].priceThb || 0)
          : null;
      const pngBlob = await renderBlogCoverToPngBlob({
        h1: target.h1 || "FareTarget Travel Guide",
        category: target.category,
        lang: target.lang,
        ctaOrigin: target.cta_origin,
        ctaDest: target.cta_dest,
        priceHintThb: firstBarPrice && firstBarPrice > 0 ? firstBarPrice : null,
      });
      const pngFile = new File([pngBlob], `${cleanPrefix}-fb-cover.png`, {
        type: "image/png",
      });
      const fd = new FormData();
      fd.append("file", pngFile);
      fd.append("slug", `${cleanPrefix}-fb-cover`);
      fd.append("alt", sanitizeVisualCopy(target.h1, target.lang));
      const uploadResp = await fetch("/api/admin/media", { method: "POST", body: fd });
      const uploadJson = (await uploadResp.json()) as { url?: string; error?: string };
      if (!uploadResp.ok || !uploadJson.url) {
        throw new Error(uploadJson.error || "อัปโหลด PNG สำหรับ Facebook ไม่สำเร็จ");
      }
      return uploadJson.url;
    } finally {
      setFbCoverConverting(false);
    }
  };

  const openFacebookQueueModal = async (overridePost?: BlogPost) => {
    const target = overridePost
      ? {
          id: overridePost.id,
          slug: overridePost.slug,
          h1: overridePost.h1,
          status: overridePost.status,
          meta_description: overridePost.meta_description,
          excerpt: overridePost.excerpt,
          content_markdown: overridePost.content_markdown,
          cover_image_url: overridePost.cover_image_url,
          lang: overridePost.lang,
          category: overridePost.category,
          cta_origin: overridePost.cta_origin,
          cta_dest: overridePost.cta_dest,
          infographic_json: overridePost.infographic_json,
        }
      : {
          id: form.id || "",
          slug: form.slug.trim(),
          h1: form.h1.trim(),
          status: form.status,
          meta_description: form.meta_description.trim(),
          excerpt: form.excerpt.trim(),
          content_markdown: normalizeHtmlTableFragments(form.content_markdown || ""),
          cover_image_url: form.cover_image_url.trim(),
          lang: form.lang,
          category: form.category,
          cta_origin: form.cta_origin,
          cta_dest: form.cta_dest,
          infographic_json: form.infographic_json,
        };

    if (!target.id || !target.slug) {
      setBannerMsg({
        type: "err",
        text: "กรุณาบันทึกบทความและระบุ Slug ก่อนส่งเข้าคิว Facebook",
      });
      return;
    }

    const existing = fbQueueByPostId[target.id] || null;
    setFbDraftPost(target);
    setFbDuplicateItem(
      existing &&
        (existing.status === "approved" ||
          existing.status === "pending_review" ||
          existing.status === "published")
        ? existing
        : null
    );
    setFbConfirmDuplicate(false);
    setFbScheduleMode("auto");
    setFbManualDateTime(defaultBangkokFutureInput());
    setFbModalError(null);
    setFbCaptionInput("");
    setFbFirstCommentInput("");
    setFbImageUrlPreview(target.cover_image_url);
    setFbModalOpen(true);
    setFbModalLoading(true);

    try {
      const [pngResult, genResp] = await Promise.all([
        ensureFacebookPngCover(target).catch((err) => {
          setFbModalError(
            err instanceof Error ? err.message : "แปลงภาพปกเป็น PNG ไม่สำเร็จ"
          );
          return target.cover_image_url;
        }),
        fetch("/api/admin/social/blog-queue", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "generate_caption",
            blogPostId: target.id,
            slug: target.slug,
            h1: target.h1,
            metaDescription: target.meta_description,
            excerpt: target.excerpt,
            contentMarkdown: target.content_markdown,
            lang: target.lang,
          }),
        }),
      ]);

      setFbImageUrlPreview(pngResult);
      const genJson = (await genResp.json()) as {
        captionText?: string;
        firstCommentText?: string;
        suggestedSlot?: ConflictFreeSlotSuggestion;
        error?: string;
      };
      if (!genResp.ok) {
        setFbModalError(genJson.error || "สร้างแคปชัน Facebook อัตโนมัติไม่สำเร็จ");
        return;
      }
      setFbCaptionInput(genJson.captionText || "");
      setFbFirstCommentInput(genJson.firstCommentText || "");
      if (genJson.suggestedSlot) {
        setFbAutoSlotSuggestion(genJson.suggestedSlot);
      }
    } catch (err) {
      setFbModalError(
        err instanceof Error ? err.message : "เตรียมข้อมูลโพสต์ Facebook ไม่สำเร็จ"
      );
    } finally {
      setFbModalLoading(false);
    }
  };

  const handleRegenerateFbCaption = async () => {
    if (!fbDraftPost) return;
    setFbModalLoading(true);
    setFbModalError(null);
    try {
      const resp = await fetch("/api/admin/social/blog-queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_caption",
          blogPostId: fbDraftPost.id,
          slug: fbDraftPost.slug,
          h1: fbDraftPost.h1,
          metaDescription: fbDraftPost.meta_description,
          excerpt: fbDraftPost.excerpt,
          contentMarkdown: fbDraftPost.content_markdown,
          lang: fbDraftPost.lang,
        }),
      });
      const json = (await resp.json()) as {
        captionText?: string;
        firstCommentText?: string;
        suggestedSlot?: ConflictFreeSlotSuggestion;
        error?: string;
      };
      if (!resp.ok) {
        setFbModalError(json.error || "สร้างแคปชันใหม่ไม่สำเร็จ");
        return;
      }
      if (json.captionText) setFbCaptionInput(json.captionText);
      if (json.firstCommentText) setFbFirstCommentInput(json.firstCommentText);
      if (json.suggestedSlot) setFbAutoSlotSuggestion(json.suggestedSlot);
    } catch (err) {
      setFbModalError(err instanceof Error ? err.message : "สร้างแคปชันใหม่ไม่สำเร็จ");
    } finally {
      setFbModalLoading(false);
    }
  };

  const handleSubmitFacebookQueue = async (mode: "queue" | "post_now") => {
    if (!fbDraftPost) return;
    setFbModalSubmitting(true);
    setFbModalError(null);
    try {
      let resolvedImageUrl = fbImageUrlPreview.trim();
      if (!resolvedImageUrl || /\.svg(\?|$)/i.test(resolvedImageUrl)) {
        resolvedImageUrl = await ensureFacebookPngCover(fbDraftPost);
        setFbImageUrlPreview(resolvedImageUrl);
      }

      const resp = await fetch("/api/admin/social/blog-queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: mode,
          blogPostId: fbDraftPost.id,
          slug: fbDraftPost.slug,
          title: fbDraftPost.h1,
          h1: fbDraftPost.h1,
          lang: fbDraftPost.lang,
          imageUrl: resolvedImageUrl,
          captionText: fbCaptionInput,
          firstCommentText: fbFirstCommentInput,
          scheduleMode: fbScheduleMode,
          manualDateTime: fbScheduleMode === "manual" ? fbManualDateTime : undefined,
          scheduledForIso:
            fbScheduleMode === "auto"
              ? fbAutoSlotSuggestion?.scheduledForIso
              : undefined,
          confirmDuplicate: fbConfirmDuplicate,
        }),
      });

      const json = (await resp.json()) as {
        ok?: boolean;
        duplicate?: boolean;
        existingItem?: SocialPostQueueItem;
        slotLabel?: string;
        postId?: string;
        warning?: string;
        error?: string;
      };

      if (resp.status === 409 && json.duplicate && json.existingItem) {
        setFbDuplicateItem(json.existingItem);
        setFbModalError(
          json.error || "บทความนี้มีประวัติในคิว Facebook แล้ว กรุณาติ๊กยืนยันหากต้องการส่งซ้ำ"
        );
        return;
      }

      if (!resp.ok || !json.ok) {
        setFbModalError(json.error || "ส่งโพสต์ Facebook ไม่สำเร็จ");
        return;
      }

      await refreshFbQueueStatus();
      setFbModalOpen(false);
      setBannerMsg({
        type: "ok",
        text:
          mode === "post_now"
            ? `โพสต์ "${fbDraftPost.slug}" ลง Facebook Page สำเร็จแล้ว (Post ID: ${json.postId || "-"})${
                json.warning ? ` — หมายเหตุคอมเมนต์แรก: ${json.warning}` : " พร้อมแนบลิงก์ในคอมเมนต์แรก"
              }`
            : `จัดคิวโพสต์ Facebook สำหรับ "${fbDraftPost.slug}" เรียบร้อยแล้ว (${
                json.slotLabel || fbAutoSlotSuggestion?.displayLabelTh || "ตามเวลาที่กำหนด"
              })`,
      });
    } catch (err) {
      setFbModalError(err instanceof Error ? err.message : "ส่งข้อมูลคิว Facebook ไม่สำเร็จ");
    } finally {
      setFbModalSubmitting(false);
    }
  };

  useEffect(() => {
    fetch("/api/admin/auth", { cache: "no-store" })
      .then((r) => r.json() as Promise<{ authenticated?: boolean; secretConfigured?: boolean; isLocalHost?: boolean }>)
      .then((d) => {
        setAuthenticated(Boolean(d.authenticated));
        setSecretConfigured(Boolean(d.secretConfigured));
        setIsLocalHost(Boolean(d.isLocalHost));
        if (d.authenticated) {
          void loadPosts();
        }
      })
      .finally(() => setAuthLoading(false));
  }, [loadPosts]);

  useEffect(() => {
    if (!navMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (navMenuRef.current && !navMenuRef.current.contains(e.target as Node)) {
        setNavMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNavMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [navMenuOpen]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    const resp = await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passphrase }),
    });
    const json = (await resp.json()) as { authenticated?: boolean; error?: string };
    if (!resp.ok || !json.authenticated) {
      setAuthError(json.error || "เข้าสู่ระบบไม่สำเร็จ");
      return;
    }
    setAuthenticated(true);
    setPassphrase("");
    await loadPosts();
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
  };

  const insertAtCursor = (snippet: string) => {
    const el = markdownRef.current;
    if (!el) {
      setForm((prev) => ({
        ...prev,
        content_markdown: `${prev.content_markdown}\n${snippet}`,
      }));
      return;
    }
    const start = el.selectionStart ?? form.content_markdown.length;
    const end = el.selectionEnd ?? form.content_markdown.length;
    const next =
      form.content_markdown.slice(0, start) + snippet + form.content_markdown.slice(end);
    setForm((prev) => ({ ...prev, content_markdown: next }));
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleUploadFile = async (file: File, overrideTarget?: "inline" | "cover") => {
    const effectiveTarget = overrideTarget ?? uploadTarget;
    const chosenAlt =
      pendingUploadAlt.trim() ||
      (effectiveTarget === "cover"
        ? form.cover_image_alt.trim() || form.h1.trim() || "ภาพปกบทความ FareTarget"
        : file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ") ||
          form.h1.trim() ||
          "ภาพประกอบบทความ FareTarget");

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("slug", form.slug || form.h1 || "faretarget-blog");
      fd.append("alt", chosenAlt);

      const resp = await adminFetch("/api/admin/media", { method: "POST", body: fd });
      const json = (await resp.json().catch(() => ({}))) as {
        url?: string;
        alt?: string;
        markdownSnippet?: string;
        error?: string;
      };
      if (resp.status === 401) {
        setBannerMsg({ type: "err", text: formatAdminUnauthorizedMsg });
        return;
      }
      if (!resp.ok || !json.url) {
        setBannerMsg({ type: "err", text: json.error || "อัปโหลดรูปไม่สำเร็จ" });
        return;
      }

      const finalAlt = json.alt || chosenAlt;
      setSessionUploadedMedia((prev) => {
        const filtered = prev.filter((m) => m.url !== json.url);
        return [{ url: json.url!, alt: finalAlt }, ...filtered].slice(0, 12);
      });

      if (effectiveTarget === "cover") {
        await syncCoverImageToPostAndFb(
          json.url!,
          form.cover_image_alt.trim() || finalAlt,
          `อัปโหลดและตั้งเป็นรูปปกแล้ว (${json.url})`
        );
      } else if (editorInputMode === "live" && liveEditorRef.current) {
        const capText = pendingUploadCaption.trim();
        const figHtml = `<figure><img src="${json.url}" alt="${finalAlt.replace(/"/g, "&quot;")}" /><figcaption>${capText || "คลิกเพื่อแก้ไขคำบรรยายใต้ภาพ..."}</figcaption></figure><p><br></p>`;
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && liveEditorRef.current.contains(sel.anchorNode)) {
          const range = sel.getRangeAt(0);
          range.deleteContents();
          const frag = range.createContextualFragment(figHtml);
          range.insertNode(frag);
          range.collapse(false);
        } else {
          liveEditorRef.current.insertAdjacentHTML("beforeend", figHtml);
        }
        const nextMd = htmlToCleanMarkdown(liveEditorRef.current.innerHTML);
        setForm((prev) => ({ ...prev, content_markdown: nextMd }));
        setBannerMsg({ type: "ok", text: "อัปโหลดรูปภาพและแทรกในโหมด Live แล้ว (คงรูปปกเดิมไว้)" });
      } else {
        const snippet = buildImageSnippetWithCaption(json.url, finalAlt, pendingUploadCaption);
        insertAtCursor(snippet);
        setBannerMsg({ type: "ok", text: "อัปโหลดรูปภาพและแทรกในเนื้อหาแล้ว (คงรูปปกเดิมไว้)" });
      }
      setPendingUploadAlt("");
      setPendingUploadCaption("");
    } finally {
      setUploading(false);
    }
  };

  const handlePasteInEditor = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find((it) => it.type.startsWith("image/"));
    if (imgItem) {
      const f = imgItem.getAsFile();
      if (f) {
        e.preventDefault();
        setUploadTarget("inline");
        await handleUploadFile(f, "inline");
        return;
      }
    }

    const html = e.clipboardData?.getData("text/html") || "";
    if (
      html &&
      /<(h[1-6]|strong|b|ul|ol|li|table|tr|blockquote|p)\b/i.test(html)
    ) {
      const md = htmlToCleanMarkdown(html);
      if (md) {
        e.preventDefault();
        insertAtCursor(md);
      }
    }
  };

  useEffect(() => {
    if (routeManuallyEdited) return;
    const detected = detectRouteFromH1(form.h1);
    setRouteOrigin(detected.origin || normalizeStudioAirportCode(form.cta_origin) || "BKK");
    setRouteDest(detected.dest || normalizeStudioAirportCode(form.cta_dest) || "");
  }, [form.h1, form.cta_origin, form.cta_dest, routeManuallyEdited]);

  const handleAutoFormatWithFlights = async () => {
    if (!form.content_markdown.trim()) {
      setBannerMsg({ type: "err", text: "กรุณาวางหรือพิมพ์เนื้อหาก่อนกดจัดรูปแบบ" });
      return;
    }
    const activeOrigin = normalizeStudioAirportCode(routeOrigin) || "BKK";
    const activeDest = normalizeStudioAirportCode(routeDest);
    setAutoFormattingFlights(true);
    try {
      const resp = await fetch("/api/admin/posts/ai-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "auto_format_with_flights",
          h1: form.h1,
          content_markdown: normalizeHtmlTableFragments(form.content_markdown || ""),
          origin: activeOrigin,
          dest: activeDest,
          lang: form.lang,
        }),
      });
      const json = (await resp.json()) as {
        content_markdown?: string;
        origin?: string;
        dest?: string;
        assistantNote?: string;
        error?: string;
      };
      if (!resp.ok || !json.content_markdown) {
        setBannerMsg({ type: "err", text: json.error || "จัดรูปแบบไม่สำเร็จ" });
        return;
      }
      setForm((prev) => ({
        ...prev,
        content_markdown: json.content_markdown!,
        cta_origin: activeOrigin || json.origin || prev.cta_origin || "BKK",
        cta_dest: activeDest || json.dest || prev.cta_dest,
      }));
      if (editorInputMode === "live" && liveEditorRef.current) {
        liveEditorRef.current.innerHTML = markdownToEditableHtml(json.content_markdown!);
      }
      setBannerMsg({
        type: "ok",
        text: json.assistantNote || "จัดรูปแบบ Markdown + แทรกตารางเที่ยวบินและ [scan] เรียบร้อย",
      });
    } catch (err) {
      setBannerMsg({
        type: "err",
        text: err instanceof Error ? err.message : "จัดรูปแบบไม่สำเร็จ",
      });
    } finally {
      setAutoFormattingFlights(false);
    }
  };

  const handleSyncRouteInArticle = async () => {
    const activeOrigin = normalizeStudioAirportCode(routeOrigin) || "BKK";
    const activeDest = normalizeStudioAirportCode(routeDest);
    if (!activeDest) {
      setBannerMsg({ type: "err", text: "กรุณาระบุปลายทางก่อนกดอัปเดตในบทความ" });
      return;
    }
    setSyncingRouteTable(true);
    try {
      const resp = await fetch("/api/admin/posts/ai-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sync_route_table",
          h1: form.h1,
          content_markdown: normalizeHtmlTableFragments(form.content_markdown || ""),
          origin: activeOrigin,
          dest: activeDest,
          lang: form.lang,
        }),
      });
      const json = (await resp.json()) as {
        flightTableMd?: string;
        scanShortcode?: string;
        origin?: string;
        dest?: string;
        assistantNote?: string;
        error?: string;
      };
      if (!resp.ok || !json.flightTableMd || !json.scanShortcode) {
        setBannerMsg({ type: "err", text: json.error || "อัปเดตตารางเที่ยวบินไม่สำเร็จ" });
        return;
      }

      let nextMd = form.content_markdown || "";
      const radarBlockRe =
        /(?:^###\s+ตาราง[^\n]*FareTarget Radar[^\n]*\n+)?^\|[^\n]*\n\|[\s:|-]+\|\n(?:\|[^\n]*\n?)+(?:\n*\*สำรวจช่วง[^\n]*\*)?/im;
      const fallbackFlightTableRe =
        /(?:^###\s+[^\n]*(?:เที่ยวบิน|ราคา|เส้นทาง)[^\n]*\n+)?^\|[^\n]*(?:สายการบิน|เส้นทาง)[^\n]*\n\|[\s:|-]+\|\n(?:\|[^\n]*\n?)+(?:\n*\*สำรวจช่วง[^\n]*\*)?/im;

      if (radarBlockRe.test(nextMd)) {
        nextMd = nextMd.replace(radarBlockRe, json.flightTableMd);
      } else if (fallbackFlightTableRe.test(nextMd)) {
        nextMd = nextMd.replace(fallbackFlightTableRe, json.flightTableMd);
      } else {
        nextMd = `${nextMd.trimEnd()}\n\n${json.flightTableMd}\n`;
      }

      if (/\[scan\b[^\]]*\]/i.test(nextMd)) {
        nextMd = nextMd.replace(/\[scan\b[^\]]*\]/gi, json.scanShortcode);
      } else {
        nextMd = `${nextMd.trimEnd()}\n\n${json.scanShortcode}\n`;
      }

      setForm((prev) => ({
        ...prev,
        content_markdown: nextMd,
        cta_origin: activeOrigin,
        cta_dest: activeDest,
      }));
      if (editorInputMode === "live" && liveEditorRef.current) {
        liveEditorRef.current.innerHTML = markdownToEditableHtml(nextMd);
      }
      setBannerMsg({
        type: "ok",
        text: json.assistantNote || `อัปเดตตารางเที่ยวบินและ [scan] สำหรับ ${activeOrigin} → ${activeDest} ในบทความแล้ว`,
      });
    } catch (err) {
      setBannerMsg({
        type: "err",
        text: err instanceof Error ? err.message : "อัปเดตตารางเที่ยวบินไม่สำเร็จ",
      });
    } finally {
      setSyncingRouteTable(false);
    }
  };

  const handleLiveEditorPaste = async (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find((it) => it.type.startsWith("image/"));
    if (imgItem) {
      const f = imgItem.getAsFile();
      if (f) {
        e.preventDefault();
        setUploadTarget("inline");
        await handleUploadFile(f, "inline");
      }
    }
  };

  const articleMediaItems = useMemo(() => {
    const out: Array<{ url: string; alt: string }> = [];
    const seen = new Set<string>();
    const add = (url: string, alt: string) => {
      const u = url.trim();
      if (!u || seen.has(u)) return;
      seen.add(u);
      out.push({ url: u, alt: alt.trim() || "ภาพประกอบบทความ FareTarget" });
    };
    for (const m of sessionUploadedMedia) {
      add(m.url, m.alt);
    }
    const mdMatches = form.content_markdown.matchAll(/!\[([^\]]*)\]\((\S+?)(?:\s+"[^"]*")?\)/g);
    for (const match of mdMatches) {
      add(match[2], match[1]);
    }
    const htmlImgMatches = form.content_markdown.matchAll(/<img\b[^>]*src=["']([^"']+)["'][^>]*>/gi);
    for (const match of htmlImgMatches) {
      const altMatch = /\balt=["']([^"']*)["']/i.exec(match[0]);
      add(match[1], altMatch?.[1] || "");
    }
    return out;
  }, [sessionUploadedMedia, form.content_markdown]);

  const autoEnqueueFacebookAfterPublish = async (
    savedPost: BlogPost,
    basePublishIso: string
  ): Promise<{
    ok: boolean;
    slotLabel?: string;
    skippedAlreadyPublished?: boolean;
    error?: string;
  }> => {
    try {
      const baseMs = Date.parse(basePublishIso);
      const targetMs = (Number.isFinite(baseMs) ? baseMs : Date.now()) + 30 * 60 * 1000;
      const scheduledForIso = new Date(targetMs).toISOString();

      const resolvedImageUrl = await ensureFacebookPngCover({
        slug: savedPost.slug,
        h1: savedPost.h1,
        cover_image_url: savedPost.cover_image_url,
        lang: savedPost.lang,
        category: savedPost.category,
        cta_origin: savedPost.cta_origin,
        cta_dest: savedPost.cta_dest,
        infographic_json: savedPost.infographic_json,
      });

      const fbResp = await fetch("/api/admin/social/blog-queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "auto_queue",
          blogPostId: savedPost.id,
          slug: savedPost.slug,
          title: savedPost.h1,
          h1: savedPost.h1,
          metaDescription: savedPost.meta_description,
          excerpt: savedPost.excerpt,
          contentMarkdown: savedPost.content_markdown,
          lang: savedPost.lang,
          imageUrl: resolvedImageUrl,
          scheduledForIso,
        }),
      });
      const fbJson = (await fbResp.json()) as {
        ok?: boolean;
        slotLabel?: string;
        skippedAlreadyPublished?: boolean;
        error?: string;
      };
      if (!fbResp.ok || !fbJson.ok) {
        return {
          ok: false,
          error: fbJson.error || "จัดคิว Facebook อัตโนมัติไม่สำเร็จ",
        };
      }
      await refreshFbQueueStatus();
      return {
        ok: true,
        slotLabel: fbJson.slotLabel,
        skippedAlreadyPublished: fbJson.skippedAlreadyPublished,
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "จัดคิว Facebook อัตโนมัติไม่สำเร็จ",
      };
    }
  };

  const handleSave = async (targetStatus: BlogStatus, explicitPublishedAt?: string) => {
    setBannerMsg(null);
    if (
      (targetStatus === "published" ||
        targetStatus === "scheduled" ||
        targetStatus === "approved") &&
      !seoAudit.canPublish
    ) {
      setBannerMsg({
        type: "err",
        text: seoAudit.errors[0] || "กรุณาแก้ไขรายการ SEO สีแดงให้ครบก่อนกด Approve & Publish",
      });
      return;
    }

    const effectivePublishedAt =
      explicitPublishedAt ||
      (targetStatus === "published" &&
      (form.status !== "published" ||
        !form.published_at ||
        Date.parse(form.published_at) > Date.now())
        ? new Date().toISOString()
        : undefined);

    const wasAlreadyPublished = form.status === "published" && targetStatus === "published";
    const existingPost = form.id ? posts.find((p) => p.id === form.id) : undefined;
    if (
      existingPost &&
      (existingPost.content_markdown || "").trim().length > 0 &&
      (form.content_markdown || "").trim().length === 0
    ) {
      const okEmpty =
        typeof window !== "undefined"
          ? window.confirm(
              "เนื้อหาบทความปัจจุบันว่างเปล่า แต่ฉบับร่างเดิมมีเนื้อหาอยู่ ต้องการบันทึกทับเป็นค่าว่างจริงหรือไม่?"
            )
          : false;
      if (!okEmpty) return;
    }
    setSaving(true);
    try {
      const payload = {
        slug: form.slug || form.h1,
        status: targetStatus,
        lang: form.lang,
        translation_group_id: form.translation_group_id.trim() || null,
        h1: form.h1,
        meta_title: form.meta_title || form.h1,
        meta_description: form.meta_description || form.excerpt,
        og_title: form.og_title,
        og_description: form.og_description,
        excerpt: form.excerpt,
        cover_image_url: form.cover_image_url,
        cover_image_alt: form.cover_image_alt,
        cover_focus: form.cover_focus,
        category: form.category,
        tags: form.tagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        content_markdown: normalizeHtmlTableFragments(form.content_markdown || ""),
        faqs_json: form.faqs_json,
        references_json: form.references_json,
        infographic_json: form.infographic_json ?? null,
        cta_origin: form.cta_origin,
        cta_dest: form.cta_dest,
        cta_label: form.cta_label,
        ai_generated: form.ai_generated,
        ai_provider: form.ai_provider || "",
        admin_notes: form.admin_notes,
        author_name: form.author_name,
        ...(effectivePublishedAt ? { published_at: effectivePublishedAt } : {}),
      };

      const isEdit = Boolean(form.id);
      const endpoint = isEdit ? `/api/admin/posts/${form.id}` : "/api/admin/posts";
      const resp = await adminFetch(endpoint, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        post?: BlogPost;
        error?: string;
      };
      if (resp.status === 401) {
        setBannerMsg({ type: "err", text: formatAdminUnauthorizedMsg });
        return;
      }
      if (!resp.ok || !json.post) {
        setBannerMsg({ type: "err", text: json.error || "บันทึกบทความไม่สำเร็จ" });
        return;
      }

      clearDraftBackup(form.id);
      clearDraftBackup(json.post.id);
      setForm(postToForm(json.post));
      setSlugOverrideUnlocked(false);
      await loadPosts();

      const baseSuccessText = wasAlreadyPublished
        ? `อัปเดตบทความ "${json.post.slug}" (Save Changes) เรียบร้อยแล้ว`
        : targetStatus === "published"
          ? `Approve & เผยแพร่ "${json.post.slug}" ออนไลน์เรียบร้อยแล้ว`
          : (targetStatus === "scheduled" || targetStatus === "approved") && explicitPublishedAt
            ? `ตั้งเวลาเผยแพร่ "${json.post.slug}" ในวันที่ ${scheduledAtInput.replace("T", " ")} น. เรียบร้อยแล้ว`
            : `บันทึกบทความสถานะ "${statusLabel(targetStatus)}" เรียบร้อยแล้ว`;

      if (
        !wasAlreadyPublished &&
        fbAutoQueueAfterPublish &&
        (targetStatus === "published" ||
          targetStatus === "scheduled" ||
          targetStatus === "approved")
      ) {
        const basePublishIso =
          json.post.published_at || effectivePublishedAt || new Date().toISOString();
        const fbAutoRes = await autoEnqueueFacebookAfterPublish(json.post, basePublishIso);
        if (fbAutoRes.ok) {
          setBannerMsg({
            type: "ok",
            text: fbAutoRes.skippedAlreadyPublished
              ? `${baseSuccessText} (บทความนี้เคยโพสต์บน Facebook แล้วจึงไม่สร้างคิวซ้ำ)`
              : `${baseSuccessText} • จัดคิวโพสต์ Facebook อัตโนมัติ (+30 นาที) เวลา ${fbAutoRes.slotLabel || ""} แล้ว`,
          });
        } else {
          setBannerMsg({
            type: "ok",
            text: `${baseSuccessText} (แต่จัดคิว Facebook อัตโนมัติไม่สำเร็จ: ${fbAutoRes.error})`,
          });
        }
      } else {
        setBannerMsg({
          type: "ok",
          text: baseSuccessText,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const resp = await fetch(`/api/admin/posts/${id}`, { method: "DELETE" });
    if (resp.ok) {
      if (form.id === id) setForm(EMPTY_FORM);
      await loadPosts();
      setBannerMsg({ type: "ok", text: "ลบบทความออกจากคิวแล้ว" });
    }
  };

  const handleConvertInfographicPng = async () => {
    if (!form.infographic_json || !form.id) return;
    setConvertingPng(true);
    setBannerMsg(null);
    try {
      const currentPost: BlogPost = {
        id: form.id,
        slug: form.slug,
        status: form.status,
        lang: form.lang,
        h1: form.h1,
        meta_title: form.meta_title,
        meta_description: form.meta_description,
        og_title: form.og_title,
        og_description: form.og_description,
        excerpt: form.excerpt,
        cover_image_url: form.cover_image_url,
        cover_image_alt: form.cover_image_alt,
        category: form.category,
        tags: form.tagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        content_markdown: normalizeHtmlTableFragments(form.content_markdown || ""),
        faqs_json: form.faqs_json,
        references_json: form.references_json,
        infographic_json: form.infographic_json,
        cta_origin: form.cta_origin,
        cta_dest: form.cta_dest,
        cta_label: form.cta_label,
        ai_generated: form.ai_generated,
        ai_provider: form.ai_provider,
        admin_notes: form.admin_notes,
        author_name: form.author_name,
        reading_minutes: 3,
        published_at: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const { post: updated, pngUrl } = await upgradePostInfographicToPng(
        currentPost,
        form.infographic_json
      );
      setForm(postToForm(updated));
      await loadPosts();
      setBannerMsg({
        type: "ok",
        text: `แปลง Thai Infographic เป็น PNG คมชัด (${pngUrl}) และอัปเดตบทความแล้ว`,
      });
    } catch (err) {
      setBannerMsg({
        type: "err",
        text: err instanceof Error ? err.message : "แปลง Infographic เป็น PNG ไม่สำเร็จ",
      });
    } finally {
      setConvertingPng(false);
    }
  };

  const handleSendLineNotification = async () => {
    if (!form.id) return;
    setSendingLine(true);
    setBannerMsg(null);
    try {
      const resp = await fetch("/api/admin/automation/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId: form.id }),
      });
      const json = (await resp.json()) as {
        configured?: boolean;
        result?: {
          sent: boolean;
          mode: string;
          recipients: number;
          error?: string;
          flexPreview?: Record<string, unknown>;
        };
        error?: string;
      };
      if (!resp.ok || !json.result) {
        setBannerMsg({ type: "err", text: json.error || "สร้างแจ้งเตือน LINE OA ไม่สำเร็จ" });
        return;
      }
      if (json.result.flexPreview) {
        setLineFlexPreview(json.result.flexPreview);
      }
      if (json.result.sent) {
        setBannerMsg({
          type: "ok",
          text: `ส่งแจ้งเตือนบทความเข้า LINE OA สำเร็จ (${json.result.recipients} ปลายทาง)`,
        });
      } else {
        setBannerMsg({
          type: "ok",
          text: "สร้าง Flex Message สำหรับ LINE OA แล้ว (ตั้งค่า LINE_CHANNEL_ACCESS_TOKEN และ LINE_ADMIN_USER_ID เพื่อยิงเข้าแชทจริง)",
        });
      }
    } finally {
      setSendingLine(false);
    }
  };

  const visiblePosts = useMemo(() => {
    const byTab =
      activeTab === "all"
        ? posts
        : activeTab === "pending_review"
          ? posts.filter(
              (p) =>
                p.status === "pending_review" ||
                p.status === "scheduled" ||
                p.status === "approved"
            )
          : posts.filter((p) => p.status === activeTab);
    const q = queueSearch.trim().toLowerCase();
    if (!q) return byTab;
    return byTab.filter(
      (p) =>
        (p.h1 || "").toLowerCase().includes(q) ||
        (p.slug || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q)
    );
  }, [posts, activeTab, queueSearch]);

  const seoChecksList = [
    { key: "word_count", ok: seoAudit.wordCountOk, lbl: `คำ ${seoAudit.wordCount}/800+` },
    { key: "h1", ok: seoAudit.hasH1 && seoAudit.h1CountValid, lbl: "H1" },
    { key: "slug", ok: seoAudit.hasSlug, lbl: "URL Slug" },
    { key: "h2", ok: seoAudit.h2RangeOk, lbl: `H2 (${seoAudit.h2Count}/3–8)` },
    { key: "h3", ok: seoAudit.h3HierarchyOk, lbl: "H3 Hierarchy" },
    { key: "meta_title", ok: seoAudit.metaTitleOk, lbl: `SEO Title (${seoAudit.metaTitleLength})` },
    { key: "meta_desc", ok: seoAudit.metaDescriptionOk, lbl: `Meta Desc (${seoAudit.metaDescriptionLength})` },
    { key: "og_title", ok: seoAudit.ogTitleOk, lbl: `OG Title (${seoAudit.ogTitleLength})` },
    { key: "og_desc", ok: seoAudit.ogDescriptionOk, lbl: `OG Desc (${seoAudit.ogDescriptionLength})` },
    { key: "internal_links", ok: seoAudit.internalLinksOk, lbl: `Links (${seoAudit.internalLinkCount}/2+)` },
    { key: "cover", ok: seoAudit.hasCoverImage && seoAudit.hasCoverAlt, lbl: "Cover + Alt" },
    { key: "inline_alt", ok: seoAudit.missingInlineAltCount === 0, lbl: `Inline Alts (${seoAudit.inlineImageCount})` },
    { key: "faqs", ok: seoAudit.faqsOk, lbl: `FAQs (${seoAudit.faqCount}/2+)` },
    { key: "tags_refs", ok: seoAudit.hasTags && seoAudit.hasReferences && seoAudit.canonicalSchemaOk, lbl: "Tags & Refs" },
  ] as const;

  const seoPassedCount = seoChecksList.filter((c) => c.ok).length;

  const handleViewModeChange = (nextMode: "split" | "edit" | "preview") => {
    if (viewMode !== "split" && nextMode === "split") {
      prevPanelsBeforeSplitRef.current = { queueCollapsed, inspectorHidden };
      setQueueCollapsed(true);
      setInspectorHidden(true);
    } else if (viewMode === "split" && nextMode !== "split") {
      const prev = prevPanelsBeforeSplitRef.current;
      setQueueCollapsed(prev ? prev.queueCollapsed : false);
      setInspectorHidden(prev ? prev.inspectorHidden : false);
      prevPanelsBeforeSplitRef.current = null;
    }
    setViewMode(nextMode);
  };

  const handleSeoChipClick = (key: (typeof seoChecksList)[number]["key"]) => {
    if (key === "h1") {
      handleViewModeChange("edit");
      requestAnimationFrame(() => h1InputRef.current?.focus());
    } else if (key === "word_count" || key === "h2" || key === "h3" || key === "internal_links" || key === "inline_alt") {
      handleViewModeChange("edit");
      requestAnimationFrame(() => markdownRef.current?.focus());
    } else if (key === "cover") {
      handleViewModeChange("edit");
      requestAnimationFrame(() => coverAltRef.current?.focus());
    } else if (key === "slug") {
      setInspectorHidden(false);
      setInspectorOpen((s) => ({ ...s, seo: true }));
      requestAnimationFrame(() => slugInputRef.current?.focus());
    } else if (key === "meta_title") {
      setInspectorHidden(false);
      setInspectorOpen((s) => ({ ...s, seo: true }));
      requestAnimationFrame(() => metaTitleRef.current?.focus());
    } else if (key === "meta_desc") {
      setInspectorHidden(false);
      setInspectorOpen((s) => ({ ...s, seo: true }));
      requestAnimationFrame(() => metaDescRef.current?.focus());
    } else if (key === "og_title") {
      setInspectorHidden(false);
      setInspectorOpen((s) => ({ ...s, seo: true }));
      requestAnimationFrame(() => ogTitleRef.current?.focus());
    } else if (key === "og_desc") {
      setInspectorHidden(false);
      setInspectorOpen((s) => ({ ...s, seo: true }));
      requestAnimationFrame(() => ogDescRef.current?.focus());
    } else if (key === "tags_refs") {
      setInspectorHidden(false);
      setInspectorOpen((s) => ({ ...s, seo: true }));
      requestAnimationFrame(() => tagsInputRef.current?.focus());
    } else if (key === "faqs") {
      setInspectorHidden(false);
      setInspectorOpen((s) => ({ ...s, conversion: true }));
    }
  };

  if (authLoading) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#F4F6F8" }}>
        กำลังตรวจสอบสิทธิ์ Admin...
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "linear-gradient(135deg, #0A192F 0%, #1E1B4B 60%, #0F172A 100%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
        }}
      >
        <div style={{ marginBottom: 18 }}>
          <Link href="/" className="ta-brand">
            <TargetAirLogo size={32} />
            <span>
              FARE<strong>TARGET</strong>
            </span>
          </Link>
        </div>

        <form
          onSubmit={handleLogin}
          style={{
            width: "100%",
            maxWidth: 420,
            background: "#FFFFFF",
            borderRadius: 20,
            padding: "28px 24px",
            boxShadow: "0 20px 50px rgba(0,0,0,0.35)",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          <h1 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 800, color: "#0A192F" }}>
            เข้าสู่ระบบ FareTarget Blog Admin
          </h1>
          <p style={{ margin: 0, fontSize: "0.84rem", color: "#475569", lineHeight: 1.55 }}>
            พื้นที่สำหรับตรวจสอบ แก้ไข อัปโหลดสื่อ และอนุมัติเผยแพร่บทความ SEO
          </p>

          {!secretConfigured && isLocalHost && (
            <div
              style={{
                background: "#FEF3C7",
                border: "1px solid #FDE68A",
                color: "#92400E",
                borderRadius: 12,
                padding: "10px 12px",
                fontSize: "0.78rem",
                lineHeight: 1.5,
              }}
            >
              <strong>โหมดทดสอบ Localhost:</strong> ยังไม่ได้ตั้งค่า <code>ADMIN_API_SECRET</code> ใน{" "}
              <code>.env.local</code> — สามารถใส่รหัสทดสอบ <code>faretarget-local-admin</code> เพื่อเข้าใช้งานได้ทันที
            </div>
          )}

          <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: "0.84rem", fontWeight: 700, color: "#0A192F" }}>
            <span>Admin Passphrase (ADMIN_API_SECRET)</span>
            <input
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="กรอกรหัสผ่าน Admin..."
              required
              style={{
                padding: "10px 12px",
                borderRadius: 10,
                border: "1.5px solid #CBD5E1",
                fontSize: "0.94rem",
              }}
            />
          </label>

          {authError && (
            <div style={{ color: "#B91C1C", fontSize: "0.82rem", fontWeight: 700 }}>{authError}</div>
          )}

          <button
            type="submit"
            style={{
              background: "#0284C7",
              color: "#FFFFFF",
              border: "none",
              borderRadius: 10,
              padding: "11px 16px",
              fontWeight: 800,
              fontSize: "0.94rem",
              cursor: "pointer",
            }}
          >
            เข้าสู่ระบบจัดการ Blog
          </button>

          {!secretConfigured && isLocalHost && (
            <button
              type="button"
              onClick={() => setPassphrase("faretarget-local-admin")}
              style={{
                background: "#F8FAFC",
                color: "#334155",
                border: "1px solid #CBD5E1",
                borderRadius: 10,
                padding: "8px 12px",
                fontSize: "0.8rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              เติมรหัสทดสอบ Localhost อัตโนมัติ
            </button>
          )}
        </form>
      </div>
    );
  }

  const renderQueueBody = () => (
    <div className="ta-ed-queue-inner">
      <div className="ta-ed-queue-head">
        <div className="ta-ed-queue-title">
          <span>คิวบทความ</span>
          <span className="ta-ed-count-badge">{counts.all}</span>
        </div>
        <button
          type="button"
          className="ta-ed-icon-btn ta-ed-desktop-only"
          onClick={() => setQueueCollapsed(true)}
          aria-label="ย่อคิวบทความ (Focus Mode)"
          title="ย่อคิวบทความ (Focus Mode)"
        >
          <AdminIcon name="panel_left_close" size={16} />
        </button>
        <button
          type="button"
          className="ta-ed-icon-btn ta-ed-mobile-only"
          onClick={() => setMobileQueueOpen(false)}
          aria-label="ปิดคิวบทความ"
        >
          <AdminIcon name="x" size={16} />
        </button>
      </div>

      <div className="ta-ed-search-wrap">
        <span className="ta-ed-search-icon">
          <AdminIcon name="search" size={14} />
        </span>
        <input
          type="text"
          value={queueSearch}
          onChange={(e) => setQueueSearch(e.target.value)}
          placeholder="ค้นหาบทความ / slug..."
          className="ta-ed-search-input"
        />
        {queueSearch && (
          <button
            type="button"
            className="ta-ed-search-clear"
            onClick={() => setQueueSearch("")}
            aria-label="ล้างคำค้นหา"
          >
            <AdminIcon name="x" size={12} />
          </button>
        )}
      </div>

      <div className="ta-ed-filter-row">
        {(
          [
            { k: "all", lbl: "ทั้งหมด", cnt: counts.all },
            { k: "published", lbl: "ออนไลน์", cnt: counts.published },
            { k: "pending_review", lbl: "รอตรวจ", cnt: counts.pending_review },
            { k: "draft", lbl: "ร่าง", cnt: counts.draft },
          ] as const
        ).map((tab) => (
          <button
            key={tab.k}
            type="button"
            className={`ta-ed-filter-pill${activeTab === tab.k ? " active" : ""}`}
            onClick={() => setActiveTab(tab.k)}
          >
            <span>{tab.lbl}</span>
            <span className="ta-ed-filter-cnt">{tab.cnt}</span>
          </button>
        ))}
      </div>

      <div className="ta-ed-queue-list">
        {visiblePosts.length === 0 ? (
          <div className="ta-ed-queue-empty">ไม่พบบทความในหมวดที่เลือก</div>
        ) : (
          visiblePosts.map((p) => {
            const selected = form.id === p.id;
            const dotColor =
              p.status === "published"
                ? "#10B981"
                : p.status === "pending_review"
                  ? "#F59E0B"
                  : p.status === "approved" || p.status === "scheduled"
                    ? "#6366F1"
                    : "#94A3B8";
            return (
              <div
                key={p.id}
                className={`ta-ed-qcard${selected ? " selected" : ""}`}
              >
                <div className="ta-ed-qcard-top">
                  <span className="ta-ed-qcard-status">
                    <span className="ta-ed-dot" style={{ background: dotColor }} />
                    <span>{statusLabel(p.status)}</span>
                  </span>
                  {p.ai_generated && <span className="ta-ed-ai-badge">AI Draft</span>}
                </div>

                <button
                  type="button"
                  className="ta-ed-qcard-title"
                  onClick={() => {
                    setForm(postToForm(p));
                    setBannerMsg(null);
                    setMobileQueueOpen(false);
                  }}
                >
                  {p.h1 || "(ไม่มีชื่อบทความ)"}
                </button>

                <div className="ta-ed-qcard-foot">
                  <span className="ta-ed-qcard-slug">
                    <strong>[{p.lang.toUpperCase()}]</strong>{" "}
                    /{p.lang === "en" ? `en/blog/${p.slug}` : p.lang === "de" ? `de/blog/${p.slug}` : `blog/${p.slug}`}
                  </span>
                  <button
                    type="button"
                    className="ta-ed-qcard-del"
                    onClick={() => void handleDelete(p.id)}
                    aria-label="ลบบทความ"
                    title="ลบบทความ"
                  >
                    <AdminIcon name="trash" size={13} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  const renderInspectorBody = () => (
    <div className="ta-ed-inspector-inner">
      {/* Accordion 1: Publish & Schedule (Expanded by default) */}
      <section className="ta-ed-acc">
        <button
          type="button"
          className="ta-ed-acc-btn"
          onClick={() => setInspectorOpen((s) => ({ ...s, publish: !s.publish }))}
          aria-expanded={inspectorOpen.publish}
        >
          <span className="ta-ed-acc-title">
            <AdminIcon name="clock" size={15} />
            <span>เผยแพร่ & ตั้งเวลา</span>
          </span>
          <AdminIcon name={inspectorOpen.publish ? "chevron_down" : "chevron_right"} size={15} />
        </button>
        {inspectorOpen.publish && (
          <div className="ta-ed-acc-body">
            <div className="ta-ed-status-row">
              <span className="ta-ed-field-label">สถานะปัจจุบัน</span>
              <span
                style={{
                  ...statusBadgeStyle(form.status),
                  fontSize: "0.72rem",
                  fontWeight: 700,
                  padding: "3px 10px",
                  borderRadius: 9999,
                }}
              >
                {statusLabel(form.status)}
              </span>
            </div>

            {(form.status === "scheduled" || form.status === "approved") && form.published_at && (
              <div
                style={{
                  background: "#ECFDF5",
                  border: "1px solid #A7F3D0",
                  color: "#065F46",
                  borderRadius: 8,
                  padding: "8px 10px",
                  fontSize: "0.74rem",
                  fontWeight: 600,
                  lineHeight: 1.45,
                }}
              >
                ตั้งเวลา Publish บนเว็บไซต์แล้ว: {formatFbBangkokTime(form.published_at)} (ระบบ Cron จะเผยแพร่อัตโนมัติเมื่อถึงเวลา)
              </div>
            )}

            <label className="ta-ed-field">
              <span className="ta-ed-field-label">วันเวลาตั้ง Publish (เวลาไทย)</span>
              <input
                type="datetime-local"
                value={scheduledAtInput}
                onChange={(e) => setScheduledAtInput(e.target.value)}
                className="ta-ed-input"
              />
            </label>

            <div className="ta-ed-btn-stack">
              <button
                type="button"
                disabled={saving}
                className="ta-ed-btn ta-ed-btn-outline"
                onClick={() => {
                  if (!scheduledAtInput) return;
                  const iso = new Date(`${scheduledAtInput}:00+07:00`).toISOString();
                  void handleSave("scheduled", iso);
                }}
              >
                <AdminIcon name="clock" size={14} />
                <span>ตั้งเวลา Publish</span>
              </button>
              <button
                type="button"
                disabled={saving}
                className="ta-ed-btn ta-ed-btn-amber"
                onClick={() => void handleSave("pending_review")}
              >
                <AdminIcon name="send" size={14} />
                <span>ส่งคิวรอตรวจ</span>
              </button>
              {form.infographic_json && form.id && (
                <button
                  type="button"
                  disabled={convertingPng}
                  className="ta-ed-btn ta-ed-btn-outline"
                  onClick={() => void handleConvertInfographicPng()}
                >
                  <AdminIcon name="image" size={14} />
                  <span>{convertingPng ? "กำลังสร้าง PNG..." : "แปลง Infographic เป็น PNG"}</span>
                </button>
              )}
              {form.id && (
                <button
                  type="button"
                  disabled={sendingLine}
                  className="ta-ed-btn ta-ed-btn-outline"
                  onClick={() => void handleSendLineNotification()}
                >
                  <AdminIcon name="message_square" size={14} />
                  <span>{sendingLine ? "กำลังส่ง LINE..." : "ส่งแจ้งเตือน LINE OA"}</span>
                </button>
              )}

              {/* Facebook Auto-Queue Status & Trigger */}
              {(() => {
                const fbItem = form.id ? fbQueueByPostId[form.id] : undefined;
                const fbBadgeLabel = !fbItem
                  ? "ยังไม่ส่ง FB"
                  : fbItem.status === "published"
                    ? "โพสต์ลง FB แล้ว"
                    : fbItem.status === "approved" || fbItem.status === "pending_review"
                      ? `อยู่ในคิว FB (${formatFbBangkokTime(fbItem.scheduled_for || fbItem.dep_date)})`
                      : fbItem.status === "failed"
                        ? "ส่ง FB ล้มเหลว"
                        : "ฉบับร่างคิว FB";
                const fbBadgeTone = !fbItem
                  ? "neutral"
                  : fbItem.status === "published"
                    ? "green"
                    : fbItem.status === "approved" || fbItem.status === "pending_review"
                      ? "blue"
                      : "red";

                return (
                  <div className="ta-ed-fb-status-box">
                    <div className="ta-ed-fb-status-head">
                      <span className="ta-ed-field-label" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                        <AdminIcon name="megaphone" size={13} />
                        <span>คิวโพสต์ Facebook</span>
                      </span>
                      <span className={`ta-ed-fb-pill is-${fbBadgeTone}`}>
                        {fbBadgeLabel}
                      </span>
                    </div>

                    {fbItem?.fb_post_id && (
                      <a
                        href={`https://www.facebook.com/${fbItem.fb_post_id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ta-ed-fb-post-link"
                      >
                        <AdminIcon name="external_link" size={12} />
                        <span>เปิดดูโพสต์บน Facebook Page</span>
                      </a>
                    )}

                    <label className="ta-ed-fb-checkbox-row">
                      <input
                        type="checkbox"
                        checked={fbAutoQueueAfterPublish}
                        onChange={(e) => setFbAutoQueueAfterPublish(e.target.checked)}
                      />
                      <span>โพสต์ลง Facebook อัตโนมัติหลังบทความออนไลน์ (+30 นาที)</span>
                    </label>

                    <button
                      type="button"
                      disabled={!form.id || !form.slug.trim()}
                      className="ta-ed-btn ta-ed-btn-fb"
                      onClick={() => void openFacebookQueueModal()}
                    >
                      <AdminIcon name="megaphone" size={14} />
                      <span>ส่งเข้าคิว Facebook</span>
                    </button>

                    {form.id && form.status !== "published" && (
                      <p className="ta-ed-field-hint" style={{ margin: 0 }}>
                        แนะนำให้ Publish บทความก่อนถึงกำหนดเวลาโพสต์ เพื่อให้ลิงก์ในคอมเมนต์แรกเปิดอ่านได้ทันที
                      </p>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        )}
      </section>

      {/* Accordion 2: SEO & Language (Expanded by default) */}
      <section className="ta-ed-acc">
        <button
          type="button"
          className="ta-ed-acc-btn"
          onClick={() => setInspectorOpen((s) => ({ ...s, seo: !s.seo }))}
          aria-expanded={inspectorOpen.seo}
        >
          <span className="ta-ed-acc-title">
            <AdminIcon name="shield_check" size={15} />
            <span>SEO & ภาษา</span>
          </span>
          <span className="ta-ed-acc-right">
            <span className={`ta-ed-seo-score${seoAudit.canPublish ? " ok" : ""}`}>
              {seoPassedCount}/{seoChecksList.length}
            </span>
            <AdminIcon name={inspectorOpen.seo ? "chevron_down" : "chevron_right"} size={15} />
          </span>
        </button>
        {inspectorOpen.seo && (
          <div className="ta-ed-acc-body">
            {/* Compact SEO Checklist */}
            <div className="ta-ed-seo-box">
              <div className="ta-ed-seo-head">
                <span className="ta-ed-field-label">SEO Checklist</span>
                <span className="ta-ed-seo-progress">
                  ผ่าน {seoPassedCount} / {seoChecksList.length}
                </span>
              </div>
              <div className="ta-ed-seo-chips">
                {seoChecksList.map((chk) => (
                  <button
                    key={chk.key}
                    type="button"
                    onClick={() => handleSeoChipClick(chk.key)}
                    className={`ta-ed-seo-chip${chk.ok ? " ok" : " warn"}`}
                  >
                    <AdminIcon name={chk.ok ? "check" : "alert_triangle"} size={11} />
                    <span>{chk.lbl}</span>
                  </button>
                ))}
              </div>
              {seoAudit.errors.length > 0 && (
                <div className="ta-ed-seo-warn-banner">
                  <AdminIcon name="alert_triangle" size={14} />
                  <span>ต้องแก้ไขก่อน Publish: {seoAudit.errors.join(" • ")}</span>
                </div>
              )}
              {form.slug.trim() && (
                <div className="ta-ed-ext-verify-row">
                  <a
                    href={`https://search.google.com/test/rich-results?url=${encodeURIComponent(
                      `https://faretarget.com${
                        form.lang === "en"
                          ? `/en/blog/${form.slug.trim()}`
                          : form.lang === "de"
                            ? `/de/blog/${form.slug.trim()}`
                            : `/blog/${form.slug.trim()}`
                      }`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ta-ed-ext-verify-btn"
                  >
                    <AdminIcon name="external_link" size={12} />
                    <span>ตรวจสอบ Rich Results (Google)</span>
                  </a>
                  <a
                    href={`https://developers.facebook.com/tools/debug/?q=${encodeURIComponent(
                      `https://faretarget.com${
                        form.lang === "en"
                          ? `/en/blog/${form.slug.trim()}`
                          : form.lang === "de"
                            ? `/de/blog/${form.slug.trim()}`
                            : `/blog/${form.slug.trim()}`
                      }`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ta-ed-ext-verify-btn"
                  >
                    <AdminIcon name="external_link" size={12} />
                    <span>ตรวจสอบ Facebook Debugger</span>
                  </a>
                </div>
              )}
            </div>

            <div className="ta-ed-field">
              <div className="ta-ed-field-row">
                <span className="ta-ed-field-label">URL Slug (a-z, -) *</span>
                {form.status === "published" && (
                  <span className="ta-ed-slug-status-badge">
                    <AdminIcon name="lock" size={11} />
                    <span>{slugOverrideUnlocked ? "ปลดล็อกชั่วคราว" : "ล็อก URL แล้ว"}</span>
                  </span>
                )}
              </div>
              <input
                ref={slugInputRef}
                value={form.slug}
                disabled={form.status === "published" && !slugOverrideUnlocked}
                onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                placeholder="narita-vs-haneda"
                className={`ta-ed-input${
                  form.status === "published" && !slugOverrideUnlocked ? " ta-ed-input-locked" : ""
                }`}
              />
              {form.status === "published" && (
                <div className="ta-ed-slug-lock-box">
                  <div className="ta-ed-slug-lock-msg">
                    <AdminIcon name="lock" size={14} />
                    <span>
                      URL ถูกล็อกเนื่องจากบทความเผยแพร่แล้ว (การเปลี่ยน Slug จะทำให้อันดับ SEO และลิงก์เดิมเสีย)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSlugOverrideUnlocked((v) => !v)}
                    className="ta-ed-slug-override-btn"
                  >
                    {slugOverrideUnlocked ? "ล็อกคืน" : "ปลดล็อกแก้ไข Slug ฉุกเฉิน"}
                  </button>
                </div>
              )}
            </div>

            <label className="ta-ed-field">
              <div className="ta-ed-field-row">
                <span className="ta-ed-field-label">Meta Title (Google Search)</span>
                <span className={`ta-ed-char-cnt${seoAudit.metaTitleOk ? " ok" : ""}`}>
                  {form.meta_title.trim().length}/{form.lang === "th" ? 65 : 60}
                </span>
              </div>
              <input
                ref={metaTitleRef}
                value={form.meta_title}
                onChange={(e) => setForm((p) => ({ ...p, meta_title: e.target.value }))}
                placeholder="Title บน Google Search (50–65 ตัวอักษร)"
                className="ta-ed-input"
              />
            </label>

            <div className="ta-ed-field">
              <div className="ta-ed-field-row">
                <span className="ta-ed-field-label">Meta Description (Google Search)</span>
                <div className="ta-ed-og-head-right">
                  <span
                    className={`ta-ed-char-cnt${
                      seoAudit.metaDescriptionOk ? " ok" : ""
                    }`}
                  >
                    {form.meta_description.trim().length}/160
                  </span>
                  <button
                    type="button"
                    disabled={generatingMetaDesc}
                    onClick={() => void handleAutoDraftMetaDesc()}
                    className="ta-ed-ai-mini-btn"
                  >
                    <AdminIcon name="sparkles" size={11} />
                    <span>{generatingMetaDesc ? "กำลังร่าง..." : "AI Auto-Draft"}</span>
                  </button>
                </div>
              </div>
              <textarea
                ref={metaDescRef}
                rows={3}
                value={form.meta_description}
                onChange={(e) => setForm((p) => ({ ...p, meta_description: e.target.value }))}
                placeholder="สรุปเนื้อหาสั้นๆ ดึงดูดคลิกบนหน้าค้นหา Google (140–160 ตัวอักษร)"
                className="ta-ed-textarea"
              />
            </div>

            <div className="ta-ed-field">
              <div className="ta-ed-field-row">
                <span className="ta-ed-field-label">OG Title (Social)</span>
                <div className="ta-ed-og-head-right">
                  <span className={`ta-ed-char-cnt${seoAudit.ogTitleOk ? " ok" : ""}`}>
                    {form.og_title.trim().length}/90
                  </span>
                  <button
                    type="button"
                    disabled={generatingOgDraft}
                    onClick={() => void handleAutoDraftOg("og_title")}
                    className="ta-ed-ai-mini-btn"
                  >
                    <AdminIcon name="sparkles" size={11} />
                    <span>{generatingOgDraft ? "กำลังร่าง..." : "AI Auto-Draft"}</span>
                  </button>
                </div>
              </div>
              <textarea
                ref={ogTitleRef}
                rows={2}
                value={form.og_title}
                onChange={(e) => setForm((p) => ({ ...p, og_title: e.target.value }))}
                placeholder="พาดหัวสำหรับแชร์ Facebook / X (แนะนำ 60–90 ตัวอักษร แยกจาก Meta Title)"
                className="ta-ed-textarea"
              />
            </div>

            <div className="ta-ed-field">
              <div className="ta-ed-field-row">
                <span className="ta-ed-field-label">OG Description (Social)</span>
                <div className="ta-ed-og-head-right">
                  <span className={`ta-ed-char-cnt${seoAudit.ogDescriptionOk ? " ok" : ""}`}>
                    {form.og_description.trim().length}/200
                  </span>
                  <button
                    type="button"
                    disabled={generatingOgDraft}
                    onClick={() => void handleAutoDraftOg("og_description")}
                    className="ta-ed-ai-mini-btn"
                  >
                    <AdminIcon name="sparkles" size={11} />
                    <span>{generatingOgDraft ? "กำลังร่าง..." : "AI Auto-Draft"}</span>
                  </button>
                </div>
              </div>
              <textarea
                ref={ogDescRef}
                rows={3}
                value={form.og_description}
                onChange={(e) => setForm((p) => ({ ...p, og_description: e.target.value }))}
                placeholder="ข้อความเล่าเรื่อง 2 ประโยคสำหรับพรีวิวเวลาแชร์ (100–200 ตัวอักษร)"
                className="ta-ed-textarea"
              />
            </div>

            <label className="ta-ed-field">
              <span className="ta-ed-field-label">หมวดหมู่</span>
              <select
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="ta-ed-input"
              >
                <option value="airport-compare">เทียบสนามบิน</option>
                <option value="deals-tips">ทริคจองตั๋วถูก</option>
                <option value="guides">คู่มือเดินทาง</option>
                <option value="news">ข่าว & โปร</option>
              </select>
            </label>

            <label className="ta-ed-field">
              <span className="ta-ed-field-label">Tags (คั่นด้วยลูกน้ำ)</span>
              <input
                ref={tagsInputRef}
                value={form.tagsText}
                onChange={(e) => setForm((p) => ({ ...p, tagsText: e.target.value }))}
                placeholder="โตเกียว, ญี่ปุ่น, ทริคจองตั๋ว"
                className="ta-ed-input"
              />
            </label>

            <label className="ta-ed-field">
              <span className="ta-ed-field-label">ภาษาบทความ (Route)</span>
              <select
                value={form.lang}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    lang: e.target.value === "en" ? "en" : e.target.value === "de" ? "de" : "th",
                  }))
                }
                className="ta-ed-input"
              >
                <option value="th">ไทย (/blog/...)</option>
                <option value="en">English (/en/blog/...)</option>
                <option value="de">Deutsch (/de/blog/...)</option>
              </select>
            </label>

            <label className="ta-ed-field">
              <span className="ta-ed-field-label">Translation Group ID (hreflang)</span>
              <input
                value={form.translation_group_id}
                onChange={(e) =>
                  setForm((p) => ({ ...p, translation_group_id: e.target.value }))
                }
                placeholder="UUID เดียวกันระหว่าง TH และ EN (ไม่บังคับ)"
                className="ta-ed-input"
              />
            </label>
          </div>
        )}
      </section>

      {/* Accordion 3: Conversion & E-E-A-T (Collapsed by default) */}
      <section className="ta-ed-acc">
        <button
          type="button"
          className="ta-ed-acc-btn"
          onClick={() => setInspectorOpen((s) => ({ ...s, conversion: !s.conversion }))}
          aria-expanded={inspectorOpen.conversion}
        >
          <span className="ta-ed-acc-title">
            <AdminIcon name="book_open" size={15} />
            <span>Conversion & E-E-A-T</span>
          </span>
          <AdminIcon name={inspectorOpen.conversion ? "chevron_down" : "chevron_right"} size={15} />
        </button>
        {inspectorOpen.conversion && (
          <div className="ta-ed-acc-body">
            <label className="ta-ed-field">
              <span className="ta-ed-field-label">Default Scan CTA Origin</span>
              <input
                value={form.cta_origin}
                onChange={(e) => setForm((p) => ({ ...p, cta_origin: e.target.value }))}
                placeholder="BKK,DMK"
                className="ta-ed-input"
              />
            </label>
            <label className="ta-ed-field">
              <span className="ta-ed-field-label">Default Scan CTA Destination</span>
              <input
                value={form.cta_dest}
                onChange={(e) => setForm((p) => ({ ...p, cta_dest: e.target.value }))}
                placeholder="COUNTRY_JP หรือ METRO_TYO"
                className="ta-ed-input"
              />
            </label>

            {/* FAQs */}
            <div className="ta-ed-subsec">
              <div className="ta-ed-subsec-head">
                <span className="ta-ed-subsec-title">
                  <AdminIcon name="help_circle" size={14} />
                  <span>คำถามที่พบบ่อย (FAQPage SEO)</span>
                </span>
                <button
                  type="button"
                  className="ta-ed-mini-btn"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      faqs_json: [...p.faqs_json, { question: "", answer: "" }],
                    }))
                  }
                >
                  <AdminIcon name="plus" size={12} />
                  <span>เพิ่มคำถาม</span>
                </button>
              </div>
              {form.faqs_json.map((fq, fi) => (
                <div key={fi} className="ta-ed-repeat-card">
                  <input
                    value={fq.question}
                    onChange={(e) => {
                      const next = [...form.faqs_json];
                      next[fi] = { ...next[fi], question: e.target.value };
                      setForm((p) => ({ ...p, faqs_json: next }));
                    }}
                    placeholder="คำถาม..."
                    className="ta-ed-input"
                  />
                  <div className="ta-ed-repeat-row">
                    <input
                      value={fq.answer}
                      onChange={(e) => {
                        const next = [...form.faqs_json];
                        next[fi] = { ...next[fi], answer: e.target.value };
                        setForm((p) => ({ ...p, faqs_json: next }));
                      }}
                      placeholder="คำตอบ..."
                      className="ta-ed-input"
                    />
                    <button
                      type="button"
                      className="ta-ed-del-mini"
                      aria-label="ลบคำถาม"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          faqs_json: p.faqs_json.filter((_, idx) => idx !== fi),
                        }))
                      }
                    >
                      <AdminIcon name="x" size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* References */}
            <div className="ta-ed-subsec">
              <div className="ta-ed-subsec-head">
                <span className="ta-ed-subsec-title">
                  <AdminIcon name="book_open" size={14} />
                  <span>แหล่งอ้างอิง (References)</span>
                </span>
                <button
                  type="button"
                  className="ta-ed-mini-btn"
                  onClick={() =>
                    setForm((p) => ({
                      ...p,
                      references_json: [...p.references_json, { title: "", url: "" }],
                    }))
                  }
                >
                  <AdminIcon name="plus" size={12} />
                  <span>เพิ่มอ้างอิง</span>
                </button>
              </div>
              {form.references_json.map((r, ri) => (
                <div key={ri} className="ta-ed-repeat-card">
                  <input
                    value={r.title}
                    onChange={(e) => {
                      const next = [...form.references_json];
                      next[ri] = { ...next[ri], title: e.target.value };
                      setForm((p) => ({ ...p, references_json: next }));
                    }}
                    placeholder="ชื่อแหล่งอ้างอิง"
                    className="ta-ed-input"
                  />
                  <div className="ta-ed-repeat-row">
                    <input
                      value={r.url}
                      onChange={(e) => {
                        const next = [...form.references_json];
                        next[ri] = { ...next[ri], url: e.target.value };
                        setForm((p) => ({ ...p, references_json: next }));
                      }}
                      placeholder="https://..."
                      className="ta-ed-input"
                    />
                    <button
                      type="button"
                      className="ta-ed-del-mini"
                      aria-label="ลบแหล่งอ้างอิง"
                      onClick={() =>
                        setForm((p) => ({
                          ...p,
                          references_json: p.references_json.filter((_, idx) => idx !== ri),
                        }))
                      }
                    >
                      <AdminIcon name="x" size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Accordion 4: Team Notes (Collapsed by default) */}
      <section className="ta-ed-acc">
        <button
          type="button"
          className="ta-ed-acc-btn"
          onClick={() => setInspectorOpen((s) => ({ ...s, notes: !s.notes }))}
          aria-expanded={inspectorOpen.notes}
        >
          <span className="ta-ed-acc-title">
            <AdminIcon name="edit" size={15} />
            <span>บันทึกทีม (Admin Notes)</span>
          </span>
          <AdminIcon name={inspectorOpen.notes ? "chevron_down" : "chevron_right"} size={15} />
        </button>
        {inspectorOpen.notes && (
          <div className="ta-ed-acc-body">
            <label className="ta-ed-field">
              <span className="ta-ed-field-label">บันทึกสำหรับ Admin / AI Queue Notes</span>
              <textarea
                rows={3}
                value={form.admin_notes}
                onChange={(e) => setForm((p) => ({ ...p, admin_notes: e.target.value }))}
                placeholder="หมายเหตุการตรวจทาน..."
                className="ta-ed-textarea"
              />
            </label>
          </div>
        )}
      </section>
    </div>
  );

  const workspaceGroups: Array<{
    groupLabel: string;
    items: Array<{
      id: "editor" | "automation" | "media" | "facebook" | "gear";
      label: string;
      count: number | null;
      icon: AdminIconName;
    }>;
  }> = [
    {
      groupLabel: "CONTENT",
      items: [
        { id: "editor", label: "บทความ", count: counts.all, icon: "file_text" },
        { id: "automation", label: "AI วิจัย", count: queuedCount, icon: "sparkles" },
        { id: "media", label: "คลังรูปภาพ", count: null, icon: "image" },
      ],
    },
    {
      groupLabel: "GROWTH & AFFILIATE",
      items: [
        { id: "facebook", label: "Facebook & ตารางโพสต์", count: null, icon: "megaphone" },
        { id: "gear", label: "Travel Gear", count: null, icon: "backpack" },
      ],
    },
  ];

  const activeNavItem =
    workspaceGroups.flatMap((g) => g.items).find((it) => it.id === studioMode) ||
    workspaceGroups[0].items[0];

  return (
    <div className="ta-ed-page">
      {/* Sticky Top Workspace Bar */}
      <header className="ta-ed-topbar">
        <div className="ta-ed-topbar-inner">
          <div className="ta-ed-topbar-row">
            {/* Left: Official Logo + Breadcrumb Switcher Dropdown */}
            <div className="ta-ed-topbar-left">
              <Link href="/" className="ta-ed-brand">
                <TargetAirLogo size={26} surface="light" />
                <span>
                  FARE<strong>TARGET</strong>
                </span>
              </Link>
              <span className="ta-ed-slash" aria-hidden="true">/</span>

              <div className="ta-ed-breadcrumb-wrap" ref={navMenuRef}>
                <button
                  type="button"
                  className={`ta-ed-breadcrumb-btn${navMenuOpen ? " open" : ""}`}
                  onClick={() => setNavMenuOpen((v) => !v)}
                  aria-haspopup="menu"
                  aria-expanded={navMenuOpen}
                  aria-label="สลับหน้าทำงาน Admin"
                >
                  <AdminIcon name={activeNavItem.icon} size={15} />
                  <span className="ta-ed-breadcrumb-label">
                    {activeNavItem.label}
                    {activeNavItem.count !== null ? ` (${activeNavItem.count})` : ""}
                  </span>
                  <AdminIcon name="chevron_down" size={14} />
                </button>

                {navMenuOpen && (
                  <div className="ta-ed-breadcrumb-menu" role="menu" aria-label="Admin Sections">
                    {workspaceGroups.map((grp) => (
                      <div key={grp.groupLabel} className="ta-ed-breadcrumb-group">
                        <div className="ta-ed-breadcrumb-group-hdr">{grp.groupLabel}</div>
                        {grp.items.map((item) => {
                          const isActive = studioMode === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              role="menuitem"
                              className={`ta-ed-breadcrumb-item${isActive ? " active" : ""}`}
                              onClick={() => {
                                setStudioMode(item.id);
                                setNavMenuOpen(false);
                              }}
                            >
                              <span className="ta-ed-breadcrumb-item-left">
                                <AdminIcon name={item.icon} size={15} />
                                <span>{item.label}</span>
                                {item.count !== null && (
                                  <span className="ta-ed-count-badge">{item.count}</span>
                                )}
                              </span>
                              {isActive && (
                                <span className="ta-ed-breadcrumb-check">
                                  <AdminIcon name="check" size={14} />
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Exact Action Order (+ เขียนใหม่ -> บันทึก Draft -> ดู blog -> Approve & Publish -> Logout) */}
            <div className="ta-ed-topbar-right">
              <button
                type="button"
                disabled={syncingSheets}
                onClick={() => void handleSyncFromSheets()}
                className="ta-ed-btn ta-ed-btn-outline ta-ed-desktop-only"
                title="ดึงบทความ DRAFT_READY จาก Google Sheets มาสร้างเป็น Draft ใน Supabase"
              >
                <AdminIcon name="refresh" size={14} />
                <span>{syncingSheets ? "กำลัง Sync..." : "Sync from Sheets"}</span>
              </button>
              <button
                type="button"
                className="ta-ed-btn ta-ed-btn-ghost ta-ed-top-act"
                onClick={() => {
                  setStudioMode("editor");
                  setForm(EMPTY_FORM);
                  setBannerMsg(null);
                  setLineFlexPreview(null);
                  setNavMenuOpen(false);
                }}
                aria-label="เขียนบทความใหม่"
                title="เขียนบทความใหม่"
              >
                <AdminIcon name="plus" size={16} />
                <span className="ta-ed-desktop-only">เขียนใหม่</span>
              </button>
              {studioMode === "editor" && form.status !== "published" && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave("draft")}
                  className="ta-ed-btn ta-ed-btn-outline ta-ed-desktop-only"
                >
                  <AdminIcon name="save" size={14} />
                  <span>บันทึก Draft</span>
                </button>
              )}
              <Link
                href="/blog"
                target="_blank"
                className="ta-ed-btn ta-ed-btn-outline ta-ed-top-act"
                aria-label="ดู blog"
                title="ดู blog"
              >
                <AdminIcon name="external_link" size={15} />
                <span className="ta-ed-desktop-only">ดู blog</span>
              </Link>
              {studioMode === "editor" && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave("published")}
                  className={`ta-ed-btn ta-ed-btn-primary ta-ed-desktop-only${
                    seoAudit.canPublish ? "" : " muted"
                  }`}
                >
                  <AdminIcon name="check_circle" size={15} />
                  <span>
                    {saving
                      ? "กำลังบันทึก..."
                      : form.status === "published"
                        ? "อัปเดตบทความ (Save Changes)"
                        : "Approve & Publish"}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="ta-ed-btn ta-ed-btn-ghost ta-ed-top-act"
                aria-label="ออกจากระบบ"
                title="ออกจากระบบ"
              >
                <AdminIcon name="log_out" size={16} />
                <span className="ta-ed-desktop-only">ออก</span>
              </button>
            </div>
          </div>

          {/* Mobile Sub-Header Drawer Triggers */}
          {studioMode === "editor" && (
            <div className="ta-ed-mobile-subbar">
              <button
                type="button"
                className="ta-ed-mobile-drawer-btn"
                onClick={() => setMobileQueueOpen(true)}
              >
                <AdminIcon name="list" size={15} />
                <span>คิวบทความ ({counts.all})</span>
              </button>
              <button
                type="button"
                className="ta-ed-mobile-drawer-btn"
                onClick={() => setMobileInspectorOpen(true)}
              >
                <AdminIcon name="sliders" size={15} />
                <span>ตั้งค่า & SEO</span>
                {!seoAudit.canPublish && <span className="ta-ed-amber-dot" aria-label="SEO ไม่ครบ" />}
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="ta-admin-main ta-ed-main">
        {bannerMsg && (
          <div className={`ta-ed-banner ${bannerMsg.type}`}>
            <AdminIcon name={bannerMsg.type === "ok" ? "check_circle" : "alert_triangle"} size={16} />
            <span>{bannerMsg.text}</span>
          </div>
        )}

        {pendingBackup && (
          <div
            className="ta-ed-banner"
            style={{
              background: "#FFFBEB",
              borderColor: "#FCD34D",
              color: "#92400E",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <span>
              พบฉบับร่างสำรองในเครื่อง
              {pendingBackup.savedAt
                ? ` (${new Date(pendingBackup.savedAt).toLocaleString("th-TH")})`
                : ""}
              {" — "}
              <strong>{pendingBackup.form.h1 || pendingBackup.form.slug || "บทความใหม่"}</strong>
            </span>
            <div style={{ display: "inline-flex", gap: 8 }}>
              <button
                type="button"
                className="ta-btn ta-btn-outline"
                style={{ padding: "4px 10px", fontSize: 12.5 }}
                onClick={() => {
                  const hasCurrent = Boolean((form.content_markdown || "").trim());
                  if (hasCurrent && pendingBackup.form.content_markdown !== form.content_markdown) {
                    const ok = window.confirm(
                      "บทความปัจจุบันมีเนื้อหาอยู่ ต้องการนำฉบับร่างที่สำรองไว้มาแทนที่หรือไม่?"
                    );
                    if (!ok) return;
                  }
                  applyMarkdownWithSync(pendingBackup.form.content_markdown || "", true);
                  setForm(pendingBackup.form);
                  setPendingBackup(null);
                  setBannerMsg({
                    type: "ok",
                    text: "กู้คืนฉบับร่างที่สำรองไว้เรียบร้อยแล้ว กรุณากดบันทึก Draft เพื่อซิงค์ขึ้นระบบ",
                  });
                }}
              >
                กู้คืนฉบับร่าง
              </button>
              <button
                type="button"
                className="ta-btn ta-btn-outline"
                style={{ padding: "4px 10px", fontSize: 12.5 }}
                onClick={() => clearDraftBackup(form.id)}
              >
                ลบทิ้ง
              </button>
            </div>
          </div>
        )}

        {lineFlexPreview && (
          <details className="ta-ed-flex-details">
            <summary className="ta-ed-flex-summary">
              <AdminIcon name="message_square" size={14} />
              <span>ตัวอย่าง LINE OA Flex Message สำหรับบทความนี้ (คลิกเพื่อดู/พับ)</span>
            </summary>
            <pre className="ta-ed-flex-pre">
              {JSON.stringify(lineFlexPreview, null, 2)}
            </pre>
          </details>
        )}

        {studioMode === "media" ? (
          <AdminMediaPanel
            hasActivePost={Boolean(form.h1 || form.id || form.content_markdown)}
            onUseAsCover={(url) => {
              setStudioMode("editor");
              void syncCoverImageToPostAndFb(url, undefined, "นำรูปจากคลังมาตั้งเป็นรูปปกแล้ว");
            }}
            onInsertIntoMarkdown={(url, alt) => {
              setForm((prev) => ({
                ...prev,
                content_markdown: `${prev.content_markdown.trimEnd()}\n\n![${alt}](${url})\n`,
              }));
              setStudioMode("editor");
              setBannerMsg({ type: "ok", text: "แทรกรูปจากคลังลงท้ายเนื้อหาบทความแล้ว กดบันทึกเพื่ออัปเดต" });
            }}
          />
        ) : studioMode === "gear" ? (
          <AdminGearPanel />
        ) : studioMode === "facebook" ? (
          <AdminFacebookPanel />
        ) : studioMode === "automation" ? (
          <AdminAutomationPanel
            onQueuedCountChange={setQueuedCount}
            onPostGenerated={(generatedPost, message, flexPreview) => {
              setForm(postToForm(generatedPost));
              setBannerMsg({ type: "ok", text: message });
              if (flexPreview) setLineFlexPreview(flexPreview);
              setStudioMode("editor");
              setActiveTab("pending_review");
              void loadPosts();
            }}
            onOpenExistingPost={(pid) => {
              const found = posts.find((p) => p.id === pid);
              if (found) {
                setForm(postToForm(found));
                setStudioMode("editor");
              } else {
                void loadPosts().then(() => setStudioMode("editor"));
              }
            }}
          />
        ) : (
          <div
            className={`ta-ed-workspace${queueCollapsed ? " is-focus" : ""}${
              inspectorHidden ? " is-no-inspector" : ""
            }`}
          >
            {/* LEFT RAIL (Desktop Collapsible) */}
            {!queueCollapsed && (
              <aside className="ta-ed-left-rail">
                {renderQueueBody()}
              </aside>
            )}

            {/* CENTER EDITORIAL CANVAS */}
            <section className="ta-ed-canvas-col">
              {/* Canvas Top Toolbar */}
              <div className="ta-ed-canvas-toolbar">
                <div className="ta-ed-canvas-toolbar-left">
                  {queueCollapsed && (
                    <button
                      type="button"
                      className="ta-ed-btn ta-ed-btn-outline ta-ed-desktop-only"
                      onClick={() => setQueueCollapsed(false)}
                      title="เปิดคิวบทความ"
                    >
                      <AdminIcon name="panel_left_open" size={15} />
                      <span>คิวบทความ ({counts.all})</span>
                    </button>
                  )}

                  <div className="ta-ed-view-seg" role="group" aria-label="View mode">
                    {(
                      [
                        { k: "edit", lbl: "แก้ไข", icon: "edit" as const },
                        { k: "preview", lbl: "ตัวอย่าง", icon: "eye" as const },
                        { k: "split", lbl: "Split", icon: "columns" as const, desktopOnly: true },
                      ] as const
                    ).map((vm) => (
                      <button
                        key={vm.k}
                        type="button"
                        onClick={() => handleViewModeChange(vm.k)}
                        className={`ta-ed-view-btn${viewMode === vm.k ? " active" : ""}${
                          "desktopOnly" in vm && vm.desktopOnly ? " ta-ed-desktop-only" : ""
                        }`}
                      >
                        <AdminIcon name={vm.icon} size={14} />
                        <span>{vm.lbl}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="ta-ed-canvas-toolbar-right">
                  {form.status === "published" && form.slug && (
                    <Link
                      href={
                        form.lang === "en"
                          ? `/en/blog/${form.slug}`
                          : form.lang === "de"
                            ? `/de/blog/${form.slug}`
                            : `/blog/${form.slug}`
                      }
                      target="_blank"
                      className="ta-ed-live-link ta-ed-desktop-only"
                    >
                      <AdminIcon name="external_link" size={13} />
                      <span>
                        {form.lang === "en"
                          ? `/en/blog/${form.slug}`
                          : form.lang === "de"
                            ? `/de/blog/${form.slug}`
                            : `/blog/${form.slug}`}
                      </span>
                    </Link>
                  )}
                  <button
                    type="button"
                    disabled={factChecking}
                    onClick={() => void handleRunFactCheck()}
                    className="ta-ed-btn ta-ed-btn-outline"
                  >
                    <AdminIcon name="shield_check" size={15} />
                    <span>{factChecking ? "กำลังตรวจ..." : "AI Fact-Check"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAiAssist((v) => !v)}
                    className={`ta-ed-btn ${showAiAssist ? "ta-ed-btn-navy" : "ta-ed-btn-outline"}`}
                  >
                    <AdminIcon name="sparkles" size={15} />
                    <span>AI แก้ไข / Prompt รูป</span>
                  </button>
                  {inspectorHidden ? (
                    <button
                      type="button"
                      onClick={() => setInspectorHidden(false)}
                      className="ta-ed-btn ta-ed-btn-outline ta-ed-desktop-only"
                      title="แสดงแถบตั้งค่า & SEO (Right Inspector)"
                    >
                      <AdminIcon name="sliders" size={15} />
                      <span>ตั้งค่า & SEO</span>
                      {!seoAudit.canPublish && <span className="ta-ed-amber-dot" aria-label="SEO ไม่ครบ" />}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setInspectorHidden(true)}
                      className="ta-ed-icon-btn ta-ed-desktop-only"
                      title="ซ่อน Right Inspector เพื่อขยายพื้นที่เขียน"
                      aria-label="ซ่อน Right Inspector"
                    >
                      <AdminIcon name="sliders" size={15} />
                    </button>
                  )}
                </div>
              </div>

              {/* AI Fact-Check Report Card */}
              {factCheckReport && (
                <div className={`ta-ed-panel-card verdict-${factCheckReport.overallVerdict}`}>
                  <div className="ta-ed-panel-head">
                    <div className="ta-ed-panel-title-group">
                      <AdminIcon name="shield_check" size={16} />
                      <strong>ผลตรวจ AI Fact-Check: {factCheckReport.trustScore}/100</strong>
                      <span className="ta-ed-mini-pill">
                        {factCheckReport.mode === "gemini_search"
                          ? "Gemini + Google Search Grounding"
                          : factCheckReport.mode === "gemini_only"
                            ? "Gemini AI + FareTarget Benchmark"
                            : "FareTarget Benchmark Check"}
                      </span>
                      <span className="ta-ed-mini-pill">
                        {factCheckReport.benchmarkSource === "travelpayouts_live" ? "Live Fare Cache" : "Demo / No Live Fare"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFactCheckReport(null)}
                      className="ta-ed-icon-btn"
                      aria-label="ปิดผลตรวจ"
                    >
                      <AdminIcon name="x" size={15} />
                    </button>
                  </div>
                  <div style={{ color: "#1E293B", fontWeight: 600 }}>{factCheckReport.summaryTh}</div>
                  {factCheckReport.claims.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {factCheckReport.claims.map((c, i) => (
                        <div key={i} className="ta-ed-claim-row">
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <span className={`ta-ed-claim-badge ${c.status}`}>
                              {c.status === "verified" ? "ตรง/ยืนยันแล้ว" : c.status === "inaccurate" ? "คลาดเคลื่อน" : "ควรเช็กเพิ่ม"}
                            </span>
                            <span style={{ fontWeight: 700, color: "#0F172A" }}>{c.claim}</span>
                          </div>
                          <div style={{ color: "#475569" }}>{c.reason}</div>
                          {c.suggestedFix && (
                            <div style={{ color: "#1D4ED8", fontWeight: 600 }}>แนะนำแก้เป็น: {c.suggestedFix}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {factCheckReport.groundingSources.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", color: "#475569" }}>
                      <strong>แหล่งข้อมูลที่ AI ค้นเช็ก:</strong>
                      {factCheckReport.groundingSources.map((src, idx) => (
                        <a
                          key={idx}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ color: "#2563EB", textDecoration: "underline" }}
                        >
                          {src.title || src.url}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Editor & Preview Grid */}
              <div className={`ta-ed-editor-grid${viewMode === "split" ? " is-split" : ""}`}>
                {viewMode !== "preview" && (
                  <div className="ta-ed-paper">
                    {/* Large Notion-Style Editable H1 */}
                    <input
                      ref={h1InputRef}
                      value={form.h1}
                      onChange={(e) => setForm((p) => ({ ...p, h1: e.target.value }))}
                      placeholder="ใส่หัวข้อหลักบทความ (H1)..."
                      aria-label="หัวข้อหลักบทความ (H1)"
                      className="ta-ed-h1-input"
                    />

                    {/* Compact Cover Image Upload & Preview Block */}
                    <div
                      className={`ta-ed-cover-block${dragOver ? " drag-over" : ""}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(true);
                      }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={async (e) => {
                        e.preventDefault();
                        setDragOver(false);
                        const f = e.dataTransfer?.files?.[0];
                        if (f) await handleUploadFile(f);
                      }}
                    >
                      <div className="ta-ed-cover-top">
                        <span className="ta-ed-cover-title">
                          <AdminIcon name="image" size={15} />
                          <span>รูปปก & อัปโหลดสื่อ (รองรับลากวาง หรือ Ctrl+V ในเนื้อหา)</span>
                        </span>
                        <div className="ta-ed-upload-target-toggle">
                          <label className="ta-ed-radio-lbl">
                            <input
                              type="radio"
                              checked={uploadTarget === "inline"}
                              onChange={() => setUploadTarget("inline")}
                            />
                            <span>แทรกในเนื้อหา</span>
                          </label>
                          <label className="ta-ed-radio-lbl">
                            <input
                              type="radio"
                              checked={uploadTarget === "cover"}
                              onChange={() => setUploadTarget("cover")}
                            />
                            <span>ตั้งเป็นรูปปก</span>
                          </label>
                        </div>
                      </div>

                      <div className="ta-ed-cover-fields">
                        {form.cover_image_url && (
                          <div className="ta-ed-cover-thumb">
                            <img
                              src={form.cover_image_url}
                              alt={form.cover_image_alt || "Cover preview"}
                              style={{
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                                objectPosition:
                                  form.cover_focus === "top"
                                    ? "center top"
                                    : form.cover_focus === "bottom"
                                      ? "center bottom"
                                      : "center center",
                                display: "block",
                              }}
                            />
                          </div>
                        )}
                        <div className="ta-ed-cover-inputs">
                          <input
                            value={form.cover_image_url}
                            onChange={(e) => setForm((p) => ({ ...p, cover_image_url: e.target.value }))}
                            placeholder="URL รูปปก (16:9) หรืออัปโหลดด้านล่าง..."
                            className="ta-ed-input"
                          />
                          <input
                            ref={coverAltRef}
                            value={form.cover_image_alt}
                            onChange={(e) => setForm((p) => ({ ...p, cover_image_alt: e.target.value }))}
                            placeholder="Alt Text รูปปก (สำคัญสำหรับ SEO) *"
                            className="ta-ed-input"
                          />
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <span style={{ fontSize: 11, fontWeight: 700, color: "#64748b" }}>
                              ตำแหน่งโฟกัสรูปปก:
                            </span>
                            {(
                              [
                                { value: "top", label: "บน" },
                                { value: "center", label: "กลาง" },
                                { value: "bottom", label: "ล่าง" },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => setForm((p) => ({ ...p, cover_focus: opt.value }))}
                                className={`ta-ed-mini-btn${form.cover_focus === opt.value ? " active" : ""}`}
                                style={
                                  form.cover_focus === opt.value
                                    ? { background: "#0A192F", color: "#fff", borderColor: "#0A192F" }
                                    : undefined
                                }
                              >
                                {opt.label}
                              </button>
                            ))}
                            {form.cover_image_url && (
                              <button
                                type="button"
                                onClick={openCoverCropper}
                                className="ta-ed-mini-btn"
                                style={{
                                  marginLeft: "auto",
                                  background: "#ECFEFF",
                                  borderColor: "#0284C7",
                                  color: "#0369A1",
                                  fontWeight: 700,
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: 4,
                                }}
                              >
                                <AdminIcon name="sliders" size={12} />
                                <span>ครอป / จัดตำแหน่งรูปปก (16:9)</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="ta-ed-upload-row" style={{ flexWrap: "wrap" }}>
                        <input
                          value={pendingUploadAlt}
                          onChange={(e) => setPendingUploadAlt(e.target.value)}
                          placeholder="Alt Text ของรูป (SEO)..."
                          className="ta-ed-input"
                          style={{ flex: "1 1 180px" }}
                        />
                        <input
                          value={pendingUploadCaption}
                          onChange={(e) => setPendingUploadCaption(e.target.value)}
                          placeholder="Caption (คำบรรยายใต้ภาพ — ไม่บังคับ)..."
                          className="ta-ed-input"
                          style={{ flex: "1 1 200px" }}
                        />
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/avif"
                          style={{ display: "none" }}
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (f) await handleUploadFile(f);
                            e.target.value = "";
                          }}
                        />
                        <button
                          type="button"
                          disabled={uploading}
                          onClick={() => fileInputRef.current?.click()}
                          className="ta-ed-btn ta-ed-btn-outline"
                        >
                          <AdminIcon name="upload" size={14} />
                          <span>{uploading ? "กำลังอัปโหลด..." : "เลือกไฟล์ภาพ"}</span>
                        </button>
                      </div>

                      {articleMediaItems.length > 0 && (
                        <div
                          style={{
                            marginTop: 10,
                            paddingTop: 10,
                            borderTop: "1px dashed #CBD5E1",
                            display: "flex",
                            flexDirection: "column",
                            gap: 6,
                          }}
                        >
                          <span style={{ fontSize: "0.73rem", fontWeight: 700, color: "#334155" }}>
                            สื่อที่อัปโหลด/ใช้ในบทความนี้ ({articleMediaItems.length})
                          </span>
                          <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
                            {articleMediaItems.map((item) => {
                              const isCurrentCover = form.cover_image_url === item.url;
                              return (
                                <div
                                  key={item.url}
                                  style={{
                                    flexShrink: 0,
                                    width: 148,
                                    background: "#FFFFFF",
                                    border: isCurrentCover ? "2px solid #16A34A" : "1px solid #CBD5E1",
                                    borderRadius: 8,
                                    padding: 6,
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 5,
                                  }}
                                >
                                  <img
                                    src={item.url}
                                    alt={item.alt}
                                    style={{
                                      width: "100%",
                                      height: 76,
                                      objectFit: "cover",
                                      borderRadius: 5,
                                      display: "block",
                                      background: "#F1F5F9",
                                    }}
                                  />
                                  <div style={{ display: "flex", gap: 4 }}>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void syncCoverImageToPostAndFb(
                                          item.url,
                                          item.alt,
                                          "ตั้งรูปนี้เป็นรูปปกเรียบร้อยแล้ว"
                                        )
                                      }
                                      className="ta-ed-btn ta-ed-btn-outline"
                                      style={{
                                        flex: 1,
                                        padding: "3px 5px",
                                        fontSize: "0.68rem",
                                        fontWeight: 700,
                                        color: isCurrentCover ? "#15803D" : undefined,
                                        borderColor: isCurrentCover ? "#86EFAC" : undefined,
                                        background: isCurrentCover ? "#F0FDF4" : undefined,
                                      }}
                                    >
                                      {isCurrentCover ? "รูปปกอยู่" : "ตั้งเป็นรูปปก"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        insertAtCursor(
                                          buildImageSnippetWithCaption(item.url, item.alt, pendingUploadCaption)
                                        );
                                        setBannerMsg({ type: "ok", text: "แทรกรูปซ้ำ ณ ตำแหน่งเคอร์เซอร์แล้ว" });
                                      }}
                                      className="ta-ed-btn ta-ed-btn-outline"
                                      style={{ padding: "3px 6px", fontSize: "0.68rem" }}
                                    >
                                      แทรก
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Compact 2-Row Editor Control Bar */}
                    <div
                      style={{
                        background: "#F8FAFC",
                        border: "1px solid #E2E8F0",
                        borderRadius: 10,
                        padding: "8px 10px",
                        marginBottom: 8,
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      {/* Row 1: Route Sync (Left) + Code/Live Toggle (Right) */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          flexWrap: "wrap",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "nowrap" }}>
                          <span style={{ fontSize: "0.73rem", fontWeight: 700, color: "#334155", whiteSpace: "nowrap" }}>
                            เส้นทาง:
                          </span>

                          <div style={{ position: "relative", width: 108 }}>
                            <input
                              value={routeOrigin}
                              onFocus={() => setOpenRouteDropdown("origin")}
                              onBlur={() => setTimeout(() => setOpenRouteDropdown((v) => (v === "origin" ? null : v)), 160)}
                              onChange={(e) => {
                                setRouteManuallyEdited(true);
                                setRouteOrigin(e.target.value);
                                setOpenRouteDropdown("origin");
                              }}
                              placeholder="BKK"
                              className="ta-ed-input"
                              style={{ width: "100%", padding: "4px 8px", fontSize: "0.74rem" }}
                            />
                            {openRouteDropdown === "origin" && (
                              <div
                                style={{
                                  position: "absolute",
                                  top: "100%",
                                  left: 0,
                                  zIndex: 40,
                                  width: 245,
                                  marginTop: 4,
                                  background: "#FFFFFF",
                                  border: "1px solid #CBD5E1",
                                  borderRadius: 8,
                                  boxShadow: "0 10px 24px rgba(15, 23, 42, 0.14)",
                                  maxHeight: 220,
                                  overflowY: "auto",
                                }}
                              >
                                {filterAirportSuggestions(routeOrigin).map((item) => (
                                  <button
                                    key={`orig-${item.code}`}
                                    type="button"
                                    onMouseDown={(ev) => {
                                      ev.preventDefault();
                                      setRouteManuallyEdited(true);
                                      setRouteOrigin(item.code);
                                      setForm((p) => ({ ...p, cta_origin: item.code }));
                                      setOpenRouteDropdown(null);
                                    }}
                                    style={{
                                      display: "block",
                                      width: "100%",
                                      textAlign: "left",
                                      padding: "7px 10px",
                                      fontSize: "0.74rem",
                                      background: "transparent",
                                      border: "none",
                                      borderBottom: "1px solid #F1F5F9",
                                      cursor: "pointer",
                                      color: "#0F172A",
                                    }}
                                  >
                                    {item.label}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          <span style={{ fontSize: "0.78rem", color: "#64748B", fontWeight: 700 }}>→</span>

                          <div style={{ position: "relative", width: 144 }}>
                            <input
                              value={routeDest}
                              onFocus={() => setOpenRouteDropdown("dest")}
                              onBlur={() => setTimeout(() => setOpenRouteDropdown((v) => (v === "dest" ? null : v)), 160)}
                              onChange={(e) => {
                                setRouteManuallyEdited(true);
                                setRouteDest(e.target.value);
                                setOpenRouteDropdown("dest");
                              }}
                              placeholder="TYO, COUNTRY_CN"
                              className="ta-ed-input"
                              style={{ width: "100%", padding: "4px 8px", fontSize: "0.74rem" }}
                            />
                            {openRouteDropdown === "dest" && (
                              <div
                                style={{
                                  position: "absolute",
                                  top: "100%",
                                  left: 0,
                                  zIndex: 40,
                                  width: 245,
                                  marginTop: 4,
                                  background: "#FFFFFF",
                                  border: "1px solid #CBD5E1",
                                  borderRadius: 8,
                                  boxShadow: "0 10px 24px rgba(15, 23, 42, 0.14)",
                                  maxHeight: 220,
                                  overflowY: "auto",
                                }}
                              >
                                {filterAirportSuggestions(routeDest).map((item) => (
                                  <button
                                    key={`dest-${item.code}`}
                                    type="button"
                                    onMouseDown={(ev) => {
                                      ev.preventDefault();
                                      setRouteManuallyEdited(true);
                                      setRouteDest(item.code);
                                      setForm((p) => ({ ...p, cta_dest: item.code }));
                                      setOpenRouteDropdown(null);
                                    }}
                                    style={{
                                      display: "block",
                                      width: "100%",
                                      textAlign: "left",
                                      padding: "7px 10px",
                                      fontSize: "0.74rem",
                                      background: "transparent",
                                      border: "none",
                                      borderBottom: "1px solid #F1F5F9",
                                      cursor: "pointer",
                                      color: "#0F172A",
                                    }}
                                  >
                                    {item.label}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={syncingRouteTable}
                            onClick={() => void handleSyncRouteInArticle()}
                            className="ta-ed-btn ta-ed-btn-navy"
                            style={{ padding: "4px 10px", fontSize: "0.72rem", fontWeight: 700, whiteSpace: "nowrap" }}
                          >
                            {syncingRouteTable ? "กำลังอัปเดต..." : "อัปเดตในบทความ"}
                          </button>

                          <button
                            type="button"
                            title="รีเซ็ตตามหัวข้อ H1"
                            aria-label="รีเซ็ตตามหัวข้อ H1"
                            onClick={() => {
                              setRouteManuallyEdited(false);
                              const detected = detectRouteFromH1(form.h1);
                              const nextOrig = detected.origin || "BKK";
                              const nextDest = detected.dest || "";
                              setRouteOrigin(nextOrig);
                              setRouteDest(nextDest);
                              setForm((p) => ({
                                ...p,
                                cta_origin: nextOrig,
                                cta_dest: nextDest || p.cta_dest,
                              }));
                            }}
                            className="ta-ed-btn ta-ed-btn-outline"
                            style={{ padding: "4px 7px", fontSize: "0.76rem", lineHeight: 1 }}
                          >
                            ↺
                          </button>
                        </div>

                        <div
                          style={{
                            display: "inline-flex",
                            borderRadius: 7,
                            overflow: "hidden",
                            border: "1px solid #CBD5E1",
                            background: "#FFFFFF",
                            flexShrink: 0,
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (editorInputMode === "live" && liveEditorRef.current) {
                                const synced = safeSyncFromLiveEditor(
                                  liveEditorRef.current.innerHTML,
                                  { isBlurOrToggle: true }
                                );
                                if (synced !== formRef.current.content_markdown) {
                                  applyMarkdownWithSync(synced, true);
                                }
                              }
                              setEditorInputMode("code");
                            }}
                            style={{
                              padding: "4px 10px",
                              fontSize: "0.72rem",
                              fontWeight: 700,
                              border: "none",
                              cursor: "pointer",
                              background: editorInputMode === "code" ? "#0F172A" : "transparent",
                              color: editorInputMode === "code" ? "#FFFFFF" : "#334155",
                            }}
                          >
                            โค้ด
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              pushUndoSnapshot(formRef.current.content_markdown);
                              liveHydratedForRef.current = null;
                              setEditorInputMode("live");
                            }}
                            style={{
                              padding: "4px 10px",
                              fontSize: "0.72rem",
                              fontWeight: 700,
                              border: "none",
                              cursor: "pointer",
                              background: editorInputMode === "live" ? "#047857" : "transparent",
                              color: editorInputMode === "live" ? "#FFFFFF" : "#334155",
                            }}
                          >
                            Live
                          </button>
                        </div>
                      </div>

                      {/* Row 2: Quick Format & Insert Tools */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          flexWrap: "wrap",
                          paddingTop: 6,
                          borderTop: "1px solid #E2E8F0",
                        }}
                      >
                        <button
                          type="button"
                          disabled={autoFormattingFlights}
                          onClick={() => void handleAutoFormatWithFlights()}
                          className="ta-ed-block-btn"
                          style={{
                            background: "#ECFDF5",
                            color: "#047857",
                            borderColor: "#6EE7B7",
                            fontWeight: 800,
                          }}
                        >
                          {autoFormattingFlights ? "กำลังจัดรูปแบบ..." : "จัดรูปแบบ + แทรกตารางเที่ยวบิน"}
                        </button>
                        {[
                          { lbl: "+ H2", snip: "\n## หัวข้อย่อยใหม่\n" },
                          { lbl: "+ H3", snip: "\n### หัวข้อย่อยย่อย\n" },
                          {
                            lbl: "+ ตารางเทียบ",
                            snip: "\n| หัวข้อ | ตัวเลือก A | ตัวเลือก B |\n| --- | --- | --- |\n| ราคา | ... | ... |\n",
                          },
                        ].map((tool) => (
                          <button
                            key={tool.lbl}
                            type="button"
                            onClick={() => {
                              pushUndoSnapshot(formRef.current.content_markdown);
                              insertAtCursor(tool.snip);
                            }}
                            className="ta-ed-block-btn"
                          >
                            {tool.lbl}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            const nextOrig = normalizeStudioAirportCode(routeOrigin) || "BKK";
                            const nextDest = normalizeStudioAirportCode(routeDest) || "TYO";
                            setScanOrigin(nextOrig);
                            setScanDest(nextDest);
                            setScanLabel(`เช็กราคาตั๋วสด ${nextOrig} → ${nextDest} (±3 วัน)`);
                            setShowScanBox((v) => !v);
                          }}
                          className="ta-ed-block-btn"
                          style={{ background: "#ECFDF5", color: "#047857", borderColor: "#A7F3D0" }}
                        >
                          + กล่องสแกน FareTarget
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowHtmlBox((v) => !v)}
                          className="ta-ed-block-btn"
                          style={{ background: "#EFF6FF", color: "#1D4ED8", borderColor: "#BFDBFE" }}
                        >
                          <span>&lt;/&gt; วาง HTML</span>
                        </button>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: 4, marginLeft: "auto" }}>
                          <button
                            type="button"
                            disabled={undoStack.length === 0}
                            onClick={handleUndo}
                            title={`ย้อนกลับ (${undoStack.length}/${MAX_HISTORY} ขั้น) • Ctrl+Z`}
                            className="ta-ed-block-btn"
                            style={{
                              opacity: undoStack.length === 0 ? 0.45 : 1,
                              cursor: undoStack.length === 0 ? "not-allowed" : "pointer",
                            }}
                          >
                            Undo ({undoStack.length})
                          </button>
                          <button
                            type="button"
                            disabled={redoStack.length === 0}
                            onClick={handleRedo}
                            title={`ทำซ้ำ (${redoStack.length}/${MAX_HISTORY} ขั้น) • Ctrl+Shift+Z`}
                            className="ta-ed-block-btn"
                            style={{
                              opacity: redoStack.length === 0 ? 0.45 : 1,
                              cursor: redoStack.length === 0 ? "not-allowed" : "pointer",
                            }}
                          >
                            Redo ({redoStack.length})
                          </button>
                        </div>
                      </div>
                    </div>

                    {showScanBox && (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 8,
                          padding: 10,
                          marginBottom: 8,
                          background: "#ECFDF5",
                          border: "1px solid #A7F3D0",
                          borderRadius: 10,
                        }}
                      >
                        <div style={{ fontSize: "0.75rem", fontWeight: 800, color: "#065F46" }}>
                          แทรกกล่องสแกน FareTarget (รองรับเที่ยวเดียว &amp; ไป-กลับ)
                        </div>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                          <label style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: "0.74rem", fontWeight: 700, color: "#0F172A" }}>
                            ต้นทาง
                            <input
                              value={scanOrigin}
                              onChange={(e) => setScanOrigin(e.target.value.toUpperCase())}
                              className="ta-ed-input"
                              style={{ width: 82, padding: "4px 6px", fontSize: "0.76rem" }}
                              placeholder="BKK"
                            />
                          </label>
                          <label style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: "0.74rem", fontWeight: 700, color: "#0F172A" }}>
                            ปลายทาง
                            <input
                              value={scanDest}
                              onChange={(e) => setScanDest(e.target.value.toUpperCase())}
                              className="ta-ed-input"
                              style={{ width: 110, padding: "4px 6px", fontSize: "0.76rem" }}
                              placeholder="TYO"
                            />
                          </label>
                          <div style={{ display: "inline-flex", borderRadius: 7, overflow: "hidden", border: "1px solid #6EE7B7", background: "#FFFFFF" }}>
                            <button
                              type="button"
                              onClick={() => setScanTripType("one_way")}
                              style={{
                                padding: "4px 9px",
                                fontSize: "0.72rem",
                                fontWeight: 700,
                                border: "none",
                                cursor: "pointer",
                                background: scanTripType === "one_way" ? "#047857" : "transparent",
                                color: scanTripType === "one_way" ? "#FFFFFF" : "#065F46",
                              }}
                            >
                              เที่ยวเดียว
                            </button>
                            <button
                              type="button"
                              onClick={() => setScanTripType("round_trip")}
                              style={{
                                padding: "4px 9px",
                                fontSize: "0.72rem",
                                fontWeight: 700,
                                border: "none",
                                cursor: "pointer",
                                background: scanTripType === "round_trip" ? "#047857" : "transparent",
                                color: scanTripType === "round_trip" ? "#FFFFFF" : "#065F46",
                              }}
                            >
                              ไป-กลับ
                            </button>
                          </div>
                          {scanTripType === "round_trip" && (
                            <label style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: "0.74rem", fontWeight: 700, color: "#0F172A" }}>
                              วันกลับ (ไม่บังคับ)
                              <input
                                type="date"
                                value={scanReturnDate}
                                onChange={(e) => setScanReturnDate(e.target.value)}
                                className="ta-ed-input"
                                style={{ padding: "3px 6px", fontSize: "0.74rem" }}
                              />
                            </label>
                          )}
                        </div>
                        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                          <input
                            value={scanLabel}
                            onChange={(e) => setScanLabel(e.target.value)}
                            className="ta-ed-input"
                            style={{ flex: "1 1 220px", padding: "5px 8px", fontSize: "0.76rem" }}
                            placeholder="ข้อความบนกล่องสแกน..."
                          />
                          <button
                            type="button"
                            onClick={() => setShowScanBox(false)}
                            className="ta-ed-btn ta-ed-btn-outline"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const o = normalizeStudioAirportCode(scanOrigin) || "BKK";
                              const d = normalizeStudioAirportCode(scanDest) || "TYO";
                              const lbl =
                                scanLabel.trim() ||
                                `เช็กราคาตั๋วสด ${o} → ${d}${scanTripType === "round_trip" ? " (ไป-กลับ)" : ""} (±3 วัน)`;
                              const extraAttrs =
                                scanTripType === "round_trip"
                                  ? ` trip="round_trip"${scanReturnDate ? ` ret="${scanReturnDate}"` : ""}`
                                  : "";
                              const code = `\n[scan origin="${o}" dest="${d}" label="${lbl.replace(/"/g, "'")}"${extraAttrs}]\n`;
                              pushUndoSnapshot(formRef.current.content_markdown);
                              insertAtCursor(code);
                              setShowScanBox(false);
                              setBannerMsg({
                                type: "ok",
                                text: `แทรกกล่องสแกน FareTarget (${scanTripType === "round_trip" ? "ไป-กลับ" : "เที่ยวเดียว"}) แล้ว`,
                              });
                            }}
                            className="ta-ed-btn ta-ed-btn-navy"
                          >
                            แทรกกล่องสแกน
                          </button>
                        </div>
                      </div>
                    )}

                    {showHtmlBox && (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 6,
                          padding: 10,
                          marginBottom: 8,
                          background: "#EFF6FF",
                          border: "1px solid #BFDBFE",
                          borderRadius: 10,
                        }}
                      >
                        <span style={{ fontSize: "0.74rem", fontWeight: 700, color: "#1E3A8A" }}>
                          วางโค้ด HTML โดยตรง (เช่น &lt;h2&gt;, &lt;table&gt;, &lt;figure&gt;, &lt;figcaption&gt;)
                        </span>
                        <textarea
                          rows={4}
                          value={htmlDraftText}
                          onChange={(e) => setHtmlDraftText(e.target.value)}
                          placeholder="<h2>หัวข้อ</h2><p>เนื้อหา...</p>"
                          className="ta-ed-input"
                          style={{ width: "100%", fontFamily: "ui-monospace, monospace", fontSize: "0.76rem" }}
                        />
                        <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                          <button
                            type="button"
                            onClick={() => setShowHtmlBox(false)}
                            className="ta-ed-btn ta-ed-btn-outline"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!htmlDraftText.trim()) return;
                              pushUndoSnapshot(formRef.current.content_markdown);
                              const normalizedHtml = normalizeHtmlTableFragments(htmlDraftText.trim());
                              const nextSnippet = `\n${normalizedHtml}\n`;
                              if (editorInputMode === "live" && liveEditorRef.current) {
                                liveEditorRef.current.insertAdjacentHTML("beforeend", normalizedHtml);
                                const synced = safeSyncFromLiveEditor(liveEditorRef.current.innerHTML);
                                lastCommittedMdRef.current = synced;
                                liveHydratedForRef.current = synced;
                                setForm((p) => ({ ...p, content_markdown: synced }));
                              } else {
                                insertAtCursor(nextSnippet);
                              }
                              setHtmlDraftText("");
                              setShowHtmlBox(false);
                              setBannerMsg({ type: "ok", text: "แทรก HTML ลงในบทความแล้ว" });
                            }}
                            className="ta-ed-btn ta-ed-btn-navy"
                          >
                            แทรก HTML
                          </button>
                        </div>
                      </div>
                    )}

                    {showYoutubeBox && (
                      <div className="ta-ed-yt-box">
                        <input
                          value={youtubeDraftUrl}
                          onChange={(e) => setYoutubeDraftUrl(e.target.value)}
                          placeholder="วางลิงก์ YouTube เช่น https://www.youtube.com/watch?v=..."
                          className="ta-ed-input"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const vid = extractYouTubeId(youtubeDraftUrl);
                            if (!vid) {
                              setBannerMsg({ type: "err", text: "ลิงก์ YouTube ไม่ถูกต้อง" });
                              return;
                            }
                            insertAtCursor(`\n[youtube id="${vid}" title="วิดีโอแนะนำทริป FareTarget"]\n`);
                            setYoutubeDraftUrl("");
                            setShowYoutubeBox(false);
                          }}
                          className="ta-ed-btn ta-ed-btn-navy"
                        >
                          แทรกคลิป
                        </button>
                      </div>
                    )}

                    {/* Code Mode (Markdown/HTML) vs Live Editable Mode (WYSIWYG) */}
                    {editorInputMode === "live" ? (
                      <div
                        ref={liveEditorRef}
                        contentEditable
                        suppressContentEditableWarning
                        onInput={(e) => {
                          const synced = safeSyncFromLiveEditor(e.currentTarget.innerHTML);
                          liveHydratedForRef.current = synced;
                          setForm((p) => ({ ...p, content_markdown: synced }));
                        }}
                        onBlur={(e) => {
                          const synced = safeSyncFromLiveEditor(e.currentTarget.innerHTML, {
                            isBlurOrToggle: true,
                          });
                          liveHydratedForRef.current = synced;
                          if (synced !== formRef.current.content_markdown) {
                            setForm((p) => ({ ...p, content_markdown: synced }));
                          }
                        }}
                        onKeyDown={(e) => {
                          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
                            e.preventDefault();
                            if (e.shiftKey) handleRedo();
                            else handleUndo();
                          }
                        }}
                        onPaste={(e) => void handleLiveEditorPaste(e)}
                        className="ta-ed-markdown"
                        style={{
                          minHeight: 460,
                          maxHeight: 680,
                          overflowY: "auto",
                          background: "#FFFFFF",
                          color: "#0F172A",
                          padding: "18px 20px",
                          lineHeight: 1.7,
                          fontFamily: "inherit",
                          fontSize: "0.94rem",
                        }}
                      />
                    ) : (
                      <textarea
                        ref={markdownRef}
                        rows={20}
                        value={form.content_markdown}
                        onPaste={handlePasteInEditor}
                        onKeyDown={(e) => {
                          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
                            e.preventDefault();
                            if (e.shiftKey) handleRedo();
                            else handleUndo();
                          }
                        }}
                        onChange={(e) => setForm((p) => ({ ...p, content_markdown: e.target.value }))}
                        placeholder="เริ่มเขียนเนื้อหาบทความ Markdown ที่นี่... (รองรับ Ctrl+V วางภาพ)"
                        className="ta-ed-markdown"
                      />
                    )}
                  </div>
                )}

                {/* LIVE PREVIEW PANE */}
                {viewMode !== "edit" && (
                  <div className={`ta-ed-preview-paper${viewMode === "split" ? " is-split" : ""}`}>
                    <div className="ta-ed-preview-head">
                      <span className="ta-ed-preview-label">
                        <AdminIcon name="eye" size={14} />
                        <span>LIVE PREVIEW (หน้าเว็บจริงก่อน Approve)</span>
                      </span>
                      <span
                        style={{
                          ...statusBadgeStyle(form.status),
                          fontSize: "0.72rem",
                          fontWeight: 700,
                          padding: "2px 9px",
                          borderRadius: 9999,
                        }}
                      >
                        {statusLabel(form.status)}
                      </span>
                    </div>

                    <h1 style={{ margin: "0 0 12px", fontSize: "1.45rem", fontWeight: 800, color: "#0A192F", lineHeight: 1.35 }}>
                      {form.h1 || "(ตัวอย่างหัวข้อ H1)"}
                    </h1>

                    {form.cover_image_url && (
                      <figure
                        style={{
                          margin: "0 0 16px",
                          borderRadius: 12,
                          overflow: "hidden",
                          border: form.cover_image_alt.trim() ? "1px solid #E2E8F0" : "2px solid #EF4444",
                          background: "#0A192F",
                        }}
                      >
                        <img
                          src={form.cover_image_url}
                          alt={form.cover_image_alt || "missing alt"}
                          style={{ width: "100%", height: "auto", maxHeight: 380, objectFit: "contain", display: "block", background: "#0A192F" }}
                        />
                        {!form.cover_image_alt.trim() && (
                          <figcaption style={{ padding: 8, background: "#FEF2F2", color: "#B91C1C", fontSize: "0.76rem", fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}>
                            <AdminIcon name="alert_triangle" size={14} />
                            <span>รูปภาพปกยังขาด Alt Text</span>
                          </figcaption>
                        )}
                      </figure>
                    )}

                    <BlogArticleRenderer markdown={form.content_markdown} showAdminWarnings />
                  </div>
                )}
              </div>
            </section>

            {/* RIGHT INSPECTOR SIDEBAR (Desktop - auto-hidden in Split mode) */}
            {!inspectorHidden && (
              <aside className="ta-ed-right-inspector">
                {renderInspectorBody()}
              </aside>
            )}
          </div>
        )}
      </main>

      {/* MOBILE STICKY BOTTOM ACTION BAR */}
      {studioMode === "editor" && (
        <div className="ta-ed-mobile-bottombar">
          {form.status !== "published" && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave("draft")}
              className="ta-ed-btn ta-ed-btn-outline ta-ed-mobile-action"
            >
              <AdminIcon name="save" size={15} />
              <span>บันทึก Draft</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave("published")}
            className={`ta-ed-btn ta-ed-btn-primary ta-ed-mobile-action${
              seoAudit.canPublish ? "" : " muted"
            }`}
          >
            <AdminIcon name="check_circle" size={15} />
            <span>
              {saving
                ? "กำลังบันทึก..."
                : form.status === "published"
                  ? "อัปเดตบทความ (Save Changes)"
                  : "Approve & Publish"}
            </span>
          </button>
        </div>
      )}

      {/* MOBILE SLIDE-OVER DRAWER: LEFT QUEUE */}
      {mobileQueueOpen && (
        <div className="ta-ed-drawer-backdrop" onClick={() => setMobileQueueOpen(false)}>
          <div className="ta-ed-drawer left" onClick={(e) => e.stopPropagation()}>
            {renderQueueBody()}
          </div>
        </div>
      )}

      {/* MOBILE SLIDE-OVER DRAWER: RIGHT INSPECTOR */}
      {mobileInspectorOpen && (
        <div className="ta-ed-drawer-backdrop" onClick={() => setMobileInspectorOpen(false)}>
          <div className="ta-ed-drawer right" onClick={(e) => e.stopPropagation()}>
            <div className="ta-ed-drawer-mob-head">
              <strong>ตั้งค่า & SEO</strong>
              <button
                type="button"
                className="ta-ed-icon-btn"
                onClick={() => setMobileInspectorOpen(false)}
                aria-label="ปิดหน้าต่างตั้งค่า"
              >
                <AdminIcon name="x" size={16} />
              </button>
            </div>
            {renderInspectorBody()}
          </div>
        </div>
      )}
      {/* INTERACTIVE GROUNDED AI REWRITE RIGHT SLIDE-OVER DRAWER */}
      {showAiAssist && (
        <aside className="ta-ed-ai-drawer" aria-label="AI Grounded Rewrite Drawer">
          <div className="ta-ed-ai-drawer-head">
            <div className="ta-ed-panel-title-group">
              <AdminIcon name="sparkles" size={16} />
              <strong>AI Research &amp; Grounded Rewrite</strong>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button
                type="button"
                onClick={() => setAiUseGrounding((v) => !v)}
                className={`ta-ed-ai-ground-pill${aiUseGrounding ? " active" : ""}`}
                title="เปิด/ปิด การค้นหาข้อมูลจริงล่าสุดผ่าน Google Search Grounding"
              >
                <AdminIcon name="globe" size={13} />
                <span>{aiUseGrounding ? "Grounding ON" : "Grounding OFF"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAiAssist(false);
                  setBatchImagePreviews([]);
                }}
                className="ta-ed-icon-btn"
                aria-label="ปิดหน้าต่าง AI"
              >
                <AdminIcon name="x" size={16} />
              </button>
            </div>
          </div>

          {/* Drawer Mode Sub-Tabs */}
          <div className="ta-ed-subtabs-bar ta-ed-ai-tabs">
            <button
              type="button"
              onClick={() => setAiDrawerTab("rewrite")}
              className={`ta-ed-subtab${aiDrawerTab === "rewrite" ? " active" : ""}`}
            >
              <AdminIcon name="edit" size={14} />
              <span>ปรับแก้เนื้อหา (Research &amp; Rewrite)</span>
            </button>
            <button
              type="button"
              onClick={() => setAiDrawerTab("visual")}
              className={`ta-ed-subtab${aiDrawerTab === "visual" ? " active" : ""}`}
            >
              <AdminIcon name="image" size={14} />
              <span>Prompt รูป &amp; ปก 16:9</span>
            </button>
          </div>

          <div className="ta-ed-ai-drawer-body">
            {aiMissingKeyError && (
              <div className="ta-ed-ai-missing-key" role="alert">
                <div style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 700 }}>
                  <AdminIcon name="key" size={15} />
                  <span>ต้องตั้งค่า GEMINI_API_KEY ก่อนใช้งาน</span>
                </div>
                <div style={{ fontSize: "0.78rem", lineHeight: 1.5 }}>{aiMissingKeyError}</div>
              </div>
            )}

            {aiDrawerTab === "rewrite" ? (
              <>
                {/* Scope Selector */}
                <div className="ta-ed-ai-scope-box">
                  <div className="ta-ed-ai-section-lbl">
                    <AdminIcon name="layers" size={13} />
                    <span>ขอบเขตการแก้ไข (Scope)</span>
                  </div>
                  <div className="ta-ed-seg">
                    <button
                      type="button"
                      className={`ta-ed-seg-btn${aiScope === "full" ? " active" : ""}`}
                      onClick={() => setAiScope("full")}
                    >
                      ทั้งบทความ (Full Article)
                    </button>
                    <button
                      type="button"
                      disabled={aiH2Sections.length === 0}
                      className={`ta-ed-seg-btn${aiScope === "section" ? " active" : ""}`}
                      onClick={() => setAiScope("section")}
                      title={
                        aiH2Sections.length === 0
                          ? "บทความนี้ยังไม่มีหัวข้อ ## H2"
                          : "เลือกแก้เฉพาะ 1 หัวข้อ H2"
                      }
                    >
                      เฉพาะหัวข้อ H2 ({aiH2Sections.length})
                    </button>
                  </div>

                  {aiScope === "section" && aiH2Sections.length > 0 && (
                    <select
                      aria-label="เลือกหัวข้อ H2 ที่ต้องการให้ AI ปรับแก้"
                      value={aiSelectedH2Idx}
                      onChange={(e) => setAiSelectedH2Idx(Number(e.target.value))}
                      className="ta-ed-select"
                    >
                      {aiH2Sections.map((sec) => (
                        <option key={sec.index} value={sec.index}>
                          {sec.headingLine}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Quick Action Chips */}
                <div>
                  <div className="ta-ed-ai-section-lbl" style={{ marginBottom: 6 }}>
                    <AdminIcon name="zap" size={13} />
                    <span>คำสั่งด่วนระดับงานวิจัย (Quick Actions)</span>
                  </div>
                  <div className="ta-ed-ai-chips">
                    {[
                      {
                        label: "เจาะลึกข้อมูลเพิ่ม",
                        prompt:
                          "เจาะลึกข้อมูลเชิงวิเคราะห์ เพิ่มรายละเอียดโครงสร้างต้นทุน (Base Fare, Fuel Surcharge YQ/YR, ภาษีสนามบิน PSC) และกรณีเปรียบเทียบจริงให้ครบถ้วนโดยคงความถูกต้อง",
                      },
                      {
                        label: "ตรวจและเติมขาไป/ขากลับให้ครบ",
                        prompt:
                          "ตรวจสอบตัวเลขราคาตั๋วทุกจุดในเนื้อหานี้ แล้วระบุให้ชัดเจนทุกแห่งว่าเป็น ราคาเที่ยวเดียว (ขาไป), ราคาเที่ยวเดียว (ขากลับ), หรือ ราคาไป-กลับ (ทั้งสองขา) พร้อมเงื่อนไขภาษีและสัมภาระ",
                      },
                      {
                        label: "เพิ่มตารางเปรียบเทียบ",
                        prompt:
                          "เพิ่มหรืออัปเกรดตารางเปรียบเทียบ Markdown ให้เป็นระเบียบอ่านง่าย หากเป็นตัวเลขในอนาคตที่ยังไม่มีประกาศทางการให้ระบุ 'รอประกาศทางการ' ห้ามแต่งตัวเลข",
                      },
                      {
                        label: "ปรับโทนเป็นงานวิจัยอ้างอิงได้",
                        prompt:
                          "ปรับโทนภาษาและโครงสร้างให้เป็นรายงานวิจัยสายการบินระดับมืออาชีพ (มีประเด็นสำคัญอ้างอิงได้ ตัวเลขพร้อมขอบเขตข้อมูล และภาษาทางการชัดเจน)",
                      },
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        disabled={aiRunning !== null}
                        onClick={() => void handleAiRewrite(chip.prompt)}
                        className="ta-ed-ai-chip"
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Multi-Turn Conversation History */}
                <div className="ta-ed-ai-chat-thread">
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginBottom: 6,
                    }}
                  >
                    <span className="ta-ed-ai-section-lbl">
                      <AdminIcon name="message_square" size={13} />
                      <span>ประวัติการสนทนา (Multi-Turn)</span>
                    </span>
                    {aiChatMessages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setAiChatMessages([]);
                          setAiPendingProposal(null);
                        }}
                        className="ta-ed-mini-btn"
                      >
                        <AdminIcon name="refresh" size={12} />
                        <span>ล้างแชท</span>
                      </button>
                    )}
                  </div>

                  {aiChatMessages.length === 0 ? (
                    <div className="ta-ed-ai-empty">
                      เลือกขอบเขตด้านบนแล้วพิมพ์คำสั่ง เช่น &quot;เพิ่มตาราง Fuel Surcharge ปี 2025–2027 พร้อมแหล่งอ้างอิง&quot;
                      ระบบจะค้นหาข้อมูลจริงผ่าน Google Search Grounding ก่อนให้คุณตรวจและกด Apply
                    </div>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      {aiChatMessages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`ta-ed-ai-msg ${msg.role === "user" ? "is-user" : "is-ai"}`}
                        >
                          <div style={{ fontSize: "0.72rem", fontWeight: 700, opacity: 0.78, marginBottom: 2 }}>
                            {msg.role === "user" ? "คำสั่งแอดมิน" : "FareTarget AI Research"}
                            {msg.role === "assistant" && msg.groundingUsed
                              ? ` • Grounded (${msg.sourceCount || 0} แหล่ง)`
                              : ""}
                          </div>
                          <div>{msg.text}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Safe Preview & Auto-Citation Proposal */}
                {aiPendingProposal && (
                  <div className="ta-ed-ai-proposal">
                    <div className="ta-ed-panel-head" style={{ marginBottom: 6 }}>
                      <div className="ta-ed-panel-title-group">
                        <AdminIcon name="check_circle" size={15} />
                        <strong>ตัวอย่างผลลัพธ์ ({aiPendingProposal.scope === "section" ? aiPendingProposal.sectionHeading : "ทั้งบทความ"})</strong>
                      </div>
                      <span className="ta-ed-mini-pill">
                        {aiPendingProposal.groundingUsed ? "Verified Search" : aiPendingProposal.model}
                      </span>
                    </div>

                    <div className="ta-ed-ai-preview-pre">
                      {aiPendingProposal.proposedMarkdown}
                    </div>

                    {aiPendingProposal.sources.length > 0 && (
                      <div className="ta-ed-ai-sources">
                        <div className="ta-ed-ai-section-lbl" style={{ marginBottom: 4 }}>
                          <AdminIcon name="link" size={12} />
                          <span>แหล่งอ้างอิงที่จะเพิ่มเข้า References อัตโนมัติ ({aiPendingProposal.sources.length})</span>
                        </div>
                        <ul className="ta-ed-ai-source-list">
                          {aiPendingProposal.sources.map((src, sIdx) => (
                            <li key={sIdx}>
                              <a href={src.url} target="_blank" rel="noopener noreferrer">
                                {src.title || src.url}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="ta-ed-ai-proposal-actions">
                      <button
                        type="button"
                        onClick={handleApplyAiProposal}
                        className="ta-ed-btn ta-ed-btn-primary"
                      >
                        <AdminIcon name="check" size={14} />
                        <span>นำไปใช้ในบทความ (Apply)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAiPreviewVersion("new");
                          setShowAiPreviewModal(true);
                        }}
                        className="ta-ed-btn ta-ed-btn-outline"
                      >
                        <AdminIcon name="eye" size={14} />
                        <span>พรีวิว</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAiPendingProposal(null)}
                        className="ta-ed-btn ta-ed-btn-outline"
                      >
                        <AdminIcon name="x" size={14} />
                        <span>ทิ้งข้อเสนอ</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              /* Tab 2: Batch AI Image Studio (Max 4 Images, Lazy Supabase Upload) */
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div>
                  <div className="ta-ed-ai-section-lbl" style={{ marginBottom: 4 }}>
                    <AdminIcon name="image" size={14} />
                    <span>แนวทางภาพรวม (ไม่บังคับ)</span>
                  </div>
                  <textarea
                    rows={2}
                    value={aiInstruction}
                    onChange={(e) => setAiInstruction(e.target.value)}
                    placeholder="เช่น ภาพมุมสูงปีกเครื่องบินบินผ่านภูเขาไฟฟูจิยามเช้า สไตล์นิตยสาร..."
                    className="ta-ed-textarea"
                  />
                </div>

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <span className="ta-ed-ai-section-lbl">สัดส่วนภาพ (Aspect Ratio)</span>
                  <div className="ta-ed-seg">
                    <button
                      type="button"
                      onClick={() => setBatchAspectRatio("16:9")}
                      className={`ta-ed-seg-btn${batchAspectRatio === "16:9" ? " active" : ""}`}
                    >
                      16:9 (แนะนำ • 1024×576)
                    </button>
                    <button
                      type="button"
                      onClick={() => setBatchAspectRatio("1:1")}
                      className={`ta-ed-seg-btn${batchAspectRatio === "1:1" ? " active" : ""}`}
                    >
                      1:1 (จัตุรัส • 1024×1024)
                    </button>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    disabled={aiRunning !== null}
                    onClick={() => void handleBatchAutoPrompts()}
                    className="ta-ed-btn ta-ed-btn-navy"
                  >
                    <AdminIcon name="sparkles" size={14} />
                    <span>
                      {aiRunning === "batch_image_prompts"
                        ? "กำลังคิด Prompt..."
                        : "ให้ AI คิด Prompt 4 รูปจากบทความ"}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={aiRunning !== null}
                    onClick={() => void handleBatchGenerateImages()}
                    className="ta-ed-btn ta-ed-btn-primary"
                  >
                    <AdminIcon name="image" size={14} />
                    <span>
                      {aiRunning === "batch_generate" && batchGenProgress
                        ? `กำลังเจนรูป ${batchGenProgress.current}/${batchGenProgress.total}...`
                        : `เจนรูปทั้งหมด (${batchImageSlots.filter((s) => s.prompt.trim()).length})`}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={aiRunning !== null}
                    onClick={() => void handleGenerateImagePrompt()}
                    className="ta-ed-btn ta-ed-btn-outline"
                    title="คิด Prompt เดี่ยวสำหรับนำไปวางใน Gemini Web"
                  >
                    <AdminIcon name="copy" size={13} />
                    <span>{aiRunning === "image_prompt" ? "กำลังคิด..." : "Prompt เดี่ยว"}</span>
                  </button>
                </div>

                {/* Editable Batch Prompt List (1 to 4 Prompts) */}
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <span className="ta-ed-ai-section-lbl">
                      <span>ชุดคำสั่ง Prompt ({batchImageSlots.length}/4 รูป)</span>
                    </span>
                    {batchImageSlots.length < 4 && (
                      <button
                        type="button"
                        disabled={aiRunning !== null}
                        onClick={() =>
                          setBatchImageSlots((prev) => [
                            ...prev,
                            {
                              id: `slot-${Date.now()}`,
                              prompt: "",
                              altText: "",
                              targetHeading: "",
                            },
                          ])
                        }
                        className="ta-ed-mini-btn"
                      >
                        <AdminIcon name="plus" size={12} />
                        <span>เพิ่มรูป</span>
                      </button>
                    )}
                  </div>

                  {batchImageSlots.map((slot, sIdx) => (
                    <div
                      key={slot.id}
                      style={{
                        border: "1px solid #E2E8F0",
                        borderRadius: 10,
                        padding: 10,
                        background: "#F8FAFC",
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                        <strong style={{ fontSize: "0.74rem", color: "#0A192F" }}>
                          รูปที่ {sIdx + 1} {sIdx === 0 ? "(แนะนำเป็นรูปปก)" : ""}
                        </strong>
                        {batchImageSlots.length > 1 && (
                          <button
                            type="button"
                            disabled={aiRunning !== null}
                            onClick={() =>
                              setBatchImageSlots((prev) => prev.filter((x) => x.id !== slot.id))
                            }
                            style={{
                              background: "transparent",
                              border: "none",
                              color: "#DC2626",
                              cursor: "pointer",
                              fontSize: "0.72rem",
                              fontWeight: 700,
                            }}
                          >
                            ลบ
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={2}
                        value={slot.prompt}
                        onChange={(e) =>
                          setBatchImageSlots((prev) =>
                            prev.map((x) => (x.id === slot.id ? { ...x, prompt: e.target.value } : x))
                          )
                        }
                        placeholder="Prompt ภาษาอังกฤษ 16:9 (เช่น Wide 16:9 editorial travel photography...)"
                        className="ta-ed-textarea"
                        style={{ fontSize: "0.76rem", padding: "6px 8px" }}
                      />
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                        <input
                          value={slot.altText}
                          onChange={(e) =>
                            setBatchImageSlots((prev) =>
                              prev.map((x) => (x.id === slot.id ? { ...x, altText: e.target.value } : x))
                            )
                          }
                          placeholder="Alt Text (SEO)"
                          className="ta-ed-input"
                          style={{ fontSize: "0.74rem", padding: "5px 8px" }}
                        />
                        <input
                          value={slot.targetHeading}
                          onChange={(e) =>
                            setBatchImageSlots((prev) =>
                              prev.map((x) =>
                                x.id === slot.id ? { ...x, targetHeading: e.target.value } : x
                              )
                            )
                          }
                          placeholder="หัวข้อเป้าหมาย (เช่น Cover / H2)"
                          className="ta-ed-input"
                          style={{ fontSize: "0.74rem", padding: "5px 8px" }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Temporary 2x2 Preview Gallery (Lazy Upload to Supabase ONLY on Select) */}
                {batchImagePreviews.length > 0 && (
                  <div
                    style={{
                      borderTop: "1px solid #E5E7EB",
                      paddingTop: 12,
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <div>
                        <strong style={{ fontSize: "0.8rem", color: "#0A192F", display: "block" }}>
                          พรีวิวรูปที่เจนเสร็จ ({batchImagePreviews.length} รูป)
                        </strong>
                        <span style={{ fontSize: "0.7rem", color: "#64748B" }}>
                          รูปที่ยังไม่กดเลือกจะไม่ถูกอัปโหลดขึ้น Supabase (ไม่เปลืองพื้นที่)
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={batchUploadingSelected || aiRunning !== null}
                        onClick={() => void handleInsertAllSelectedPreviews()}
                        className="ta-ed-btn ta-ed-btn-outline ta-ed-btn-xs"
                      >
                        <AdminIcon name="upload" size={12} />
                        <span>
                          {batchUploadingSelected
                            ? "กำลังอัปโหลด..."
                            : "อัปโหลดและแทรกทั้งหมดที่เลือก"}
                        </span>
                      </button>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                        gap: 10,
                      }}
                    >
                      {batchImagePreviews.map((prevItem, pIdx) => (
                        <div
                          key={prevItem.id}
                          style={{
                            border:
                              prevItem.actionState === "cover_done"
                                ? "2px solid #36CE66"
                                : prevItem.actionState === "inserted"
                                  ? "2px solid #0284C7"
                                  : "1px solid #CBD5E1",
                            borderRadius: 10,
                            overflow: "hidden",
                            background: "#FFFFFF",
                            display: "flex",
                            flexDirection: "column",
                          }}
                        >
                          <div
                            style={{
                              position: "relative",
                              aspectRatio: prevItem.aspectRatio === "1:1" ? "1 / 1" : "16 / 9",
                              background: "#0F172A",
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={prevItem.dataUrl}
                              alt={prevItem.altText}
                              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                            />
                            <label
                              style={{
                                position: "absolute",
                                top: 6,
                                left: 6,
                                background: "rgba(10, 25, 47, 0.78)",
                                color: "#FFFFFF",
                                borderRadius: 6,
                                padding: "2px 6px",
                                fontSize: "0.68rem",
                                fontWeight: 700,
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 4,
                                cursor: "pointer",
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={prevItem.selected}
                                onChange={(e) =>
                                  setBatchImagePreviews((list) =>
                                    list.map((x) =>
                                      x.id === prevItem.id ? { ...x, selected: e.target.checked } : x
                                    )
                                  )
                                }
                              />
                              <span>#{pIdx + 1}</span>
                            </label>
                          </div>

                          <div style={{ padding: 8, display: "flex", flexDirection: "column", gap: 6 }}>
                            <div style={{ fontSize: "0.7rem", color: "#475569", lineHeight: 1.35 }}>
                              <strong>{prevItem.targetHeading || `รูปที่ ${pIdx + 1}`}:</strong>{" "}
                              {prevItem.altText}
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                              <button
                                type="button"
                                disabled={prevItem.actionState === "uploading" || batchUploadingSelected}
                                onClick={() => void handleSelectPreviewAsCover(prevItem.id)}
                                className="ta-ed-btn ta-ed-btn-primary ta-ed-btn-xs"
                                style={{ width: "100%", justifyContent: "center" }}
                              >
                                <AdminIcon name="check" size={12} />
                                <span>
                                  {prevItem.actionState === "uploading"
                                    ? "กำลังอัปโหลด..."
                                    : prevItem.actionState === "cover_done"
                                      ? "ตั้งเป็นรูปปกแล้ว"
                                      : "ตั้งเป็นรูปปก (Blog + OG + FB)"}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={prevItem.actionState === "uploading" || batchUploadingSelected}
                                onClick={() => void handleInsertPreviewIntoBody(prevItem.id)}
                                className="ta-ed-btn ta-ed-btn-outline ta-ed-btn-xs"
                                style={{ width: "100%", justifyContent: "center" }}
                              >
                                <AdminIcon name="plus" size={12} />
                                <span>
                                  {prevItem.actionState === "inserted"
                                    ? "แทรกในเนื้อหาแล้ว"
                                    : "แทรกในเนื้อหา"}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {generatedImgPrompt && (
                  <div className="ta-ed-prompt-result">
                    <div style={{ fontWeight: 700, color: "#0A192F", fontSize: "0.78rem" }}>
                      Prompt สำหรับวางใน Gemini (16:9 • No Text):
                    </div>
                    <div className="ta-ed-prompt-box">{generatedImgPrompt.imagePrompt}</div>
                    <div style={{ fontSize: "0.75rem", color: "#475569", marginTop: 6 }}>
                      <strong>Alt Text แนะนำ:</strong> {generatedImgPrompt.altText}
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(generatedImgPrompt.imagePrompt);
                          setBannerMsg({ type: "ok", text: "คัดลอก Prompt รูป 16:9 แล้ว นำไปวางใน Gemini ได้เลย" });
                        }}
                        className="ta-ed-btn ta-ed-btn-navy"
                      >
                        <AdminIcon name="copy" size={13} />
                        <span>คัดลอก Prompt</span>
                      </button>
                      <a
                        href="https://gemini.google.com/app"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ta-ed-btn ta-ed-btn-outline"
                      >
                        <AdminIcon name="external_link" size={13} />
                        <span>เปิด Gemini</span>
                      </a>
                      {generatedImgPrompt.altText && (
                        <button
                          type="button"
                          onClick={() => {
                            setForm((prev) => ({ ...prev, cover_image_alt: generatedImgPrompt.altText }));
                            setBannerMsg({ type: "ok", text: "นำ Alt Text ภาษาไทยไปใส่ในช่อง Alt Text รูปปกแล้ว" });
                          }}
                          className="ta-ed-btn ta-ed-btn-outline"
                        >
                          <AdminIcon name="check" size={13} />
                          <span>ใช้ Alt Text นี้กับรูปปก</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Inline Error Banner directly inside Drawer (never hidden behind overlay) */}
          {aiDrawerError && (
            <div className="ta-ed-ai-error-alert" role="alert">
              <AdminIcon name="alert_triangle" size={15} />
              <div style={{ flex: 1, minWidth: 0, wordBreak: "break-word" }}>
                <strong>ไม่สามารถดำเนินการผ่าน AI API ได้:</strong> {aiDrawerError}
              </div>
              <button
                type="button"
                className="ta-ed-icon-btn"
                onClick={() => setAiDrawerError(null)}
                aria-label="ปิดการแจ้งเตือนข้อผิดพลาด"
              >
                <AdminIcon name="x" size={14} />
              </button>
            </div>
          )}

          {/* Sticky Composer Footer for Rewrite Tab */}
          {aiDrawerTab === "rewrite" && (
            <form
              className="ta-ed-ai-composer"
              onSubmit={(e) => {
                e.preventDefault();
                void handleAiRewrite();
              }}
            >
              <textarea
                rows={2}
                value={aiInstruction}
                onChange={(e) => setAiInstruction(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleAiRewrite();
                  }
                }}
                placeholder="พิมพ์คำสั่งให้ AI เช่น เพิ่มตาราง Fuel Surcharge ปี 2025–2027 พร้อมแหล่งอ้างอิง..."
                className="ta-ed-textarea"
                style={{ minHeight: 54 }}
              />
              <button
                type="submit"
                disabled={aiRunning !== null || !aiInstruction.trim()}
                className="ta-ed-btn ta-ed-btn-navy"
                style={{ alignSelf: "flex-end", height: 38 }}
              >
                <AdminIcon name="send" size={14} />
                <span>{aiRunning === "rewrite" ? "กำลังวิจัย & เขียน..." : "ส่งคำสั่งให้ AI"}</span>
              </button>
            </form>
          )}
        </aside>
      )}

      {/* AI REWRITE RENDERED PREVIEW MODAL (NEW VS ORIGINAL TOGGLE) */}
      {showAiPreviewModal && aiPendingProposal && (() => {
        const originalMarkdown =
          aiPendingProposal.scope === "section"
            ? aiH2Sections[aiPendingProposal.sectionIndex]?.fullSection ||
              form.content_markdown
            : form.content_markdown;
        const previewMarkdown =
          aiPreviewVersion === "new"
            ? aiPendingProposal.proposedMarkdown
            : originalMarkdown;
        const previewTitle =
          aiPreviewVersion === "new" && aiPendingProposal.scope === "full"
            ? aiPendingProposal.proposedH1 || form.h1
            : form.h1;
        const previewMeta =
          aiPreviewVersion === "new" && aiPendingProposal.scope === "full"
            ? aiPendingProposal.proposedMetaDesc || form.meta_description
            : form.meta_description;

        return (
          <div
            className="ta-ed-preview-modal-backdrop"
            onClick={() => setShowAiPreviewModal(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="พรีวิวบทความที่ AI ปรับแก้เทียบกับฉบับเดิม"
              className="ta-ed-preview-modal"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="ta-ed-preview-modal-head">
                <div className="ta-ed-preview-modal-title-row">
                  <div className="ta-ed-panel-title-group" style={{ minWidth: 0 }}>
                    <AdminIcon name="eye" size={16} />
                    <strong style={{ whiteSpace: "nowrap" }}>พรีวิวเปรียบเทียบ</strong>
                    <span className="ta-ed-mini-pill">
                      {aiPendingProposal.scope === "section"
                        ? aiPendingProposal.sectionHeading || "เฉพาะหัวข้อ H2"
                        : "ทั้งบทความ"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAiPreviewModal(false)}
                    className="ta-ed-icon-btn ta-ed-preview-close-mob"
                    aria-label="ปิดหน้าต่างพรีวิว"
                  >
                    <AdminIcon name="x" size={16} />
                  </button>
                </div>

                <div className="ta-ed-preview-head-right">
                  <div className="ta-ed-seg is-preview-toggle" role="tablist" aria-label="เลือกเวอร์ชันพรีวิว">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={aiPreviewVersion === "new"}
                      onClick={() => setAiPreviewVersion("new")}
                      className={`ta-ed-seg-btn${aiPreviewVersion === "new" ? " active" : ""}`}
                    >
                      <AdminIcon name="sparkles" size={13} />
                      <span>ฉบับใหม่ (AI แก้ไข)</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={aiPreviewVersion === "original"}
                      onClick={() => setAiPreviewVersion("original")}
                      className={`ta-ed-seg-btn${aiPreviewVersion === "original" ? " active" : ""}`}
                    >
                      <AdminIcon name="file_text" size={13} />
                      <span>ฉบับเดิม (ปัจจุบัน)</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAiPreviewModal(false)}
                    className="ta-ed-icon-btn ta-ed-preview-close-desk"
                    aria-label="ปิดหน้าต่างพรีวิว"
                  >
                    <AdminIcon name="x" size={16} />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="ta-ed-preview-modal-body">
                <div className="ta-ed-preview-paper">
                  {aiPendingProposal.scope === "full" && previewTitle && (
                    <div style={{ marginBottom: 14, paddingBottom: 12, borderBottom: "1px solid #E5E7EB" }}>
                      <h1 style={{ margin: "0 0 6px", fontSize: "1.45rem", fontWeight: 800, color: "#0A192F", lineHeight: 1.3 }}>
                        {previewTitle}
                      </h1>
                      {previewMeta && (
                        <div style={{ fontSize: "0.8rem", color: "#64748B", lineHeight: 1.5 }}>
                          {previewMeta}
                        </div>
                      )}
                    </div>
                  )}

                  <BlogArticleRenderer
                    markdown={previewMarkdown}
                    lang={form.lang}
                    showAdminWarnings
                  />

                  {aiPreviewVersion === "new" && aiPendingProposal.sources.length > 0 && (
                    <div className="ta-ed-preview-refs-box">
                      <div className="ta-ed-ai-section-lbl" style={{ marginBottom: 6 }}>
                        <AdminIcon name="link" size={14} />
                        <span>
                          แหล่งอ้างอิงจาก Google Search Grounding ที่จะเพิ่มเข้า References อัตโนมัติ ({aiPendingProposal.sources.length})
                        </span>
                      </div>
                      <ul className="ta-ed-ai-source-list">
                        {aiPendingProposal.sources.map((src, sIdx) => (
                          <li key={sIdx}>
                            <a href={src.url} target="_blank" rel="noopener noreferrer">
                              {src.title || src.url}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              {/* Sticky Modal Footer */}
              <div className="ta-ed-preview-modal-foot">
                <button
                  type="button"
                  onClick={() => setShowAiPreviewModal(false)}
                  className="ta-ed-btn ta-ed-btn-outline"
                >
                  <AdminIcon name="x" size={14} />
                  <span>ปิด (กลับไปสั่งแก้ต่อ)</span>
                </button>
                <button
                  type="button"
                  onClick={handleApplyAiProposal}
                  className="ta-ed-btn ta-ed-btn-primary"
                >
                  <AdminIcon name="check" size={14} />
                  <span>นำไปใช้ในบทความ (Apply)</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* FACEBOOK AUTO-QUEUE PREVIEW & EDIT MODAL */}
      {fbModalOpen && fbDraftPost && (
        <div
          className="ta-ed-fb-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="พรีวิวและส่งบทความเข้าคิว Facebook"
          onClick={(e) => {
            if (e.target === e.currentTarget && !fbModalSubmitting) {
              setFbModalOpen(false);
            }
          }}
        >
          <div className="ta-ed-fb-modal">
            {/* Modal Header */}
            <div className="ta-ed-fb-modal-head">
              <div style={{ minWidth: 0 }}>
                <div className="ta-ed-fb-modal-title">
                  <AdminIcon name="megaphone" size={16} />
                  <span>ส่งบทความเข้าคิว Facebook Page</span>
                </div>
                <div className="ta-ed-fb-modal-sub">
                  โพสต์ภาพปก + แคปชัน และแนบลิงก์บทความ UTM ในคอมเมนต์แรกอัตโนมัติ
                </div>
              </div>
              <button
                type="button"
                className="ta-ed-icon-btn"
                disabled={fbModalSubmitting}
                onClick={() => setFbModalOpen(false)}
                aria-label="ปิดหน้าต่าง"
              >
                <AdminIcon name="x" size={18} />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="ta-ed-fb-modal-body">
              {fbDuplicateItem && (
                <div className="ta-ed-fb-alert is-warn">
                  <AdminIcon name="alert_triangle" size={15} />
                  <div style={{ flex: 1 }}>
                    <div>
                      <strong>พบบทความนี้ในระบบ Facebook แล้ว:</strong>{" "}
                      {fbDuplicateItem.status === "published"
                        ? `โพสต์ไปแล้วเมื่อ ${formatFbBangkokTime(fbDuplicateItem.published_at)}`
                        : `อยู่ในคิวรอโพสต์เวลา ${formatFbBangkokTime(
                            fbDuplicateItem.scheduled_for || fbDuplicateItem.dep_date
                          )}`}
                    </div>
                    <label className="ta-ed-fb-checkbox-row" style={{ marginTop: 6 }}>
                      <input
                        type="checkbox"
                        checked={fbConfirmDuplicate}
                        onChange={(e) => setFbConfirmDuplicate(e.target.checked)}
                      />
                      <span>ยืนยันต้องการสร้างคิว / โพสต์ซ้ำอีกครั้ง</span>
                    </label>
                  </div>
                </div>
              )}

              {fbDraftPost.status !== "published" && (
                <div className="ta-ed-fb-alert is-warn">
                  <AdminIcon name="alert_triangle" size={15} />
                  <span>
                    <strong>บทความนี้ยังไม่ได้เผยแพร่บนเว็บไซต์ ({statusLabel(fbDraftPost.status as BlogStatus)}):</strong>{" "}
                    สามารถจัดคิวล่วงหน้าได้ แต่ระบบจะรอจนกว่าบทความจะเป็น &ldquo;เผยแพร่แล้ว&rdquo; ก่อนโพสต์ลง Facebook อัตโนมัติ เพื่อป้องกันลิงก์ 404
                  </span>
                </div>
              )}

              {fbModalError && (
                <div className="ta-ed-fb-alert is-err">
                  <AdminIcon name="alert_triangle" size={15} />
                  <span>{fbModalError}</span>
                </div>
              )}

              {!fbGraphConfigured && (
                <div className="ta-ed-fb-alert is-info">
                  <AdminIcon name="clock" size={15} />
                  <span>
                    ยังไม่ได้เชื่อมต่อ FB_PAGE_ACCESS_TOKEN บนเครื่องนี้ สามารถบันทึกเข้าคิวล่วงหน้าได้ และ Cron จะโพสต์ให้อัตโนมัติบน Production
                  </span>
                </div>
              )}

              <div className="ta-ed-fb-grid">
                {/* Left Column: Caption, First Comment & Scheduling */}
                <div className="ta-ed-fb-form-col">
                  <div className="ta-ed-fb-field">
                    <div className="ta-ed-fb-field-top">
                      <label className="ta-ed-field-label" htmlFor="fb-caption-textarea">
                        แคปชันโพสต์ (ไม่มี URL ดิบเพื่อรักษา Reach)
                      </label>
                      <button
                        type="button"
                        disabled={fbModalLoading || fbModalSubmitting}
                        onClick={() => void handleRegenerateFbCaption()}
                        className="ta-ed-btn ta-ed-btn-outline ta-ed-btn-xs"
                      >
                        <AdminIcon name="sparkles" size={12} />
                        <span>{fbModalLoading ? "กำลังสร้าง..." : "AI สร้างแคปชันใหม่"}</span>
                      </button>
                    </div>
                    <textarea
                      id="fb-caption-textarea"
                      rows={6}
                      className="ta-ed-textarea"
                      value={fbCaptionInput}
                      disabled={fbModalLoading || fbModalSubmitting}
                      onChange={(e) => setFbCaptionInput(e.target.value)}
                      placeholder="กำลังให้ AI สรุป Hook และ 3 ประเด็นสำคัญ..."
                    />
                  </div>

                  <div className="ta-ed-fb-field">
                    <label className="ta-ed-field-label" htmlFor="fb-first-comment-input">
                      ลิงก์ในคอมเมนต์แรก (First Comment + UTM)
                    </label>
                    <textarea
                      id="fb-first-comment-input"
                      rows={2}
                      className="ta-ed-textarea"
                      value={fbFirstCommentInput}
                      disabled={fbModalLoading || fbModalSubmitting}
                      onChange={(e) => setFbFirstCommentInput(e.target.value)}
                    />
                  </div>

                  {/* Schedule Selector */}
                  <div className="ta-ed-fb-field">
                    <div className="ta-ed-field-label">เวลาตั้งโพสต์อัตโนมัติ (Asia/Bangkok)</div>
                    <div className="ta-ed-fb-mode-tabs" role="radiogroup">
                      <button
                        type="button"
                        className={`ta-ed-fb-mode-btn${fbScheduleMode === "auto" ? " active" : ""}`}
                        onClick={() => setFbScheduleMode("auto")}
                      >
                        <AdminIcon name="clock" size={13} />
                        <span>จัดคิวอัตโนมัติ (ไม่ชนโพสต์อื่น)</span>
                      </button>
                      <button
                        type="button"
                        className={`ta-ed-fb-mode-btn${fbScheduleMode === "manual" ? " active" : ""}`}
                        onClick={() => setFbScheduleMode("manual")}
                      >
                        <AdminIcon name="calendar" size={13} />
                        <span>เลือกวันและเวลาเอง</span>
                      </button>
                    </div>

                    {fbScheduleMode === "auto" ? (
                      <div className="ta-ed-fb-slot-box">
                        <div className="ta-ed-fb-slot-time">
                          {fbAutoSlotSuggestion?.displayLabelTh || "กำลังคำนวณเวลาว่าง..."}
                        </div>
                        <div className="ta-ed-fb-slot-reason">
                          {fbAutoSlotSuggestion?.reasonTh ||
                            "เว้นระยะห่างจากคิวดีลตั๋วถูกและโพสต์อื่นอย่างน้อย 3 ชั่วโมง"}
                        </div>
                      </div>
                    ) : (
                      <div style={{ marginTop: 8 }}>
                        <input
                          type="datetime-local"
                          className="ta-ed-input"
                          value={fbManualDateTime}
                          onChange={(e) => setFbManualDateTime(e.target.value)}
                        />
                        <div className="ta-ed-field-hint">
                          ระบบจะตั้งเวลาเป็นเขตเวลาไทย (UTC+7) และส่งโพสต์อัตโนมัติตามรอบ Cron 15 นาที
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column: Live Facebook Post Preview Card */}
                <div className="ta-ed-fb-preview-col">
                  <div className="ta-ed-field-label" style={{ marginBottom: 6 }}>
                    ตัวอย่างการแสดงผลบน Facebook Page
                  </div>
                  <div className="ta-ed-fb-preview-card">
                    <div className="ta-ed-fb-preview-author">
                      <div className="ta-ed-fb-avatar">FT</div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: "0.84rem", color: "#0A192F" }}>
                          FareTarget • ตั๋วเครื่องบิน &amp; ทริคเดินทาง
                        </div>
                        <div style={{ fontSize: "0.72rem", color: "#64748B" }}>
                          {fbScheduleMode === "auto"
                            ? fbAutoSlotSuggestion?.displayLabelTh || "รอจัดคิวอัตโนมัติ"
                            : fbManualDateTime
                              ? `${fbManualDateTime.replace("T", " ")} น. (ICT)`
                              : "กำหนดเวลาเอง"}
                        </div>
                      </div>
                    </div>

                    <div className="ta-ed-fb-preview-caption">
                      {fbCaptionInput || (fbModalLoading ? "กำลังสร้างแคปชัน..." : "ยังไม่มีแคปชัน")}
                    </div>

                    <div className="ta-ed-fb-preview-img-wrap">
                      {fbCoverConverting ? (
                        <div className="ta-ed-fb-img-placeholder">
                          กำลังแปลงภาพปกเป็น PNG ความละเอียดสูง...
                        </div>
                      ) : fbImageUrlPreview ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={fbImageUrlPreview}
                          alt={fbDraftPost.h1}
                          className="ta-ed-fb-preview-img"
                        />
                      ) : (
                        <div className="ta-ed-fb-img-placeholder">
                          ยังไม่มีภาพปก (PNG)
                        </div>
                      )}
                    </div>

                    <div className="ta-ed-fb-preview-comment">
                      <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "#0F172A", marginBottom: 3 }}>
                        คอมเมนต์แรก (FareTarget Page)
                      </div>
                      <div style={{ fontSize: "0.78rem", color: "#1D4ED8", wordBreak: "break-word" }}>
                        {fbFirstCommentInput || "..."}
                      </div>
                    </div>
                  </div>

                  <div className="ta-ed-fb-field" style={{ marginTop: 10 }}>
                    <div className="ta-ed-fb-field-top">
                      <label className="ta-ed-field-label" htmlFor="fb-cover-url-input">
                        URL รูปภาพโพสต์ Facebook (ซิงก์จากรูปปกบทความอัตโนมัติ)
                      </label>
                      {fbDraftPost.cover_image_url &&
                        fbImageUrlPreview.trim() !== fbDraftPost.cover_image_url.trim() && (
                          <button
                            type="button"
                            onClick={() => setFbImageUrlPreview(fbDraftPost.cover_image_url)}
                            className="ta-ed-btn ta-ed-btn-outline ta-ed-btn-xs"
                          >
                            ใช้รูปปกบทความ
                          </button>
                        )}
                    </div>
                    <input
                      id="fb-cover-url-input"
                      type="text"
                      className="ta-ed-input"
                      value={fbImageUrlPreview}
                      disabled={fbModalSubmitting || fbCoverConverting}
                      onChange={(e) => setFbImageUrlPreview(e.target.value)}
                      placeholder="https://... (PNG/JPG)"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Sticky Footer Actions */}
            <div className="ta-ed-fb-modal-foot">
              <button
                type="button"
                disabled={fbModalSubmitting}
                onClick={() => setFbModalOpen(false)}
                className="ta-ed-btn ta-ed-btn-outline"
              >
                <AdminIcon name="x" size={14} />
                <span>ยกเลิก</span>
              </button>
              <div className="ta-ed-fb-foot-actions">
                <button
                  type="button"
                  disabled={fbModalLoading || fbModalSubmitting || fbCoverConverting}
                  onClick={() => void handleSubmitFacebookQueue("post_now")}
                  className="ta-ed-btn ta-ed-btn-outline"
                >
                  <AdminIcon name="send" size={14} />
                  <span>{fbModalSubmitting ? "กำลังดำเนินการ..." : "โพสต์ทันที"}</span>
                </button>
                <button
                  type="button"
                  disabled={fbModalLoading || fbModalSubmitting || fbCoverConverting}
                  onClick={() => void handleSubmitFacebookQueue("queue")}
                  className="ta-ed-btn ta-ed-btn-fb"
                >
                  <AdminIcon name="check" size={14} />
                  <span>
                    {fbModalSubmitting ? "กำลังบันทึกคิว..." : "ยืนยันเข้าคิว Facebook"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCoverCropper && (
        <div
          className="ta-ed-modal-backdrop"
          style={{ zIndex: 85 }}
          onClick={() => {
            if (!cropperSaving) setShowCoverCropper(false);
          }}
        >
          <div
            className="ta-ed-preview-modal"
            style={{ maxWidth: 740, width: "95vw", height: "auto", maxHeight: "92vh" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="ta-ed-preview-modal-head">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <AdminIcon name="sliders" size={17} />
                <span style={{ fontWeight: 700, fontSize: "0.95rem" }}>
                  ครอปและจัดตำแหน่งรูปปก (16:9 • 1200×675)
                </span>
              </div>
              <button
                type="button"
                className="ta-ed-icon-btn"
                disabled={cropperSaving}
                onClick={() => setShowCoverCropper(false)}
                aria-label="ปิดหน้าต่างครอปรูปปก"
              >
                <AdminIcon name="x" size={16} />
              </button>
            </div>

            <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12, overflowY: "auto" }}>
              <div style={{ fontSize: "0.8rem", color: "#475569" }}>
                คลิกลากบนภาพเพื่อจัดตำแหน่ง และเลื่อนแถบซูมหรือลูกกลิ้งเมาส์เพื่อขยายภาพ เฟรมที่เห็นจะถูกบันทึกเป็นภาพ 16:9 ใช้ร่วมกันทั้งหน้าเว็บ การ์ดบทความ และ Facebook/OG
              </div>

              {(() => {
                const { drawW, drawH, maxX, maxY } = getCropperDrawMetrics(
                  cropperZoom,
                  cropperNaturalSize
                );
                const clampedX = Math.max(-maxX, Math.min(maxX, cropperOffset.x));
                const clampedY = Math.max(-maxY, Math.min(maxY, cropperOffset.y));
                return (
                  <div
                    ref={cropperContainerRef}
                    onPointerDown={(e) => {
                      if (!cropperNaturalSize) return;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      cropperDragRef.current = {
                        active: true,
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: clampedX,
                        origY: clampedY,
                      };
                    }}
                    onPointerMove={(e) => {
                      const drag = cropperDragRef.current;
                      if (!drag?.active) return;
                      const next = clampCropperOffset(
                        {
                          x: drag.origX + (e.clientX - drag.startX),
                          y: drag.origY + (e.clientY - drag.startY),
                        },
                        cropperZoom,
                        cropperNaturalSize
                      );
                      setCropperOffset(next);
                    }}
                    onPointerUp={() => {
                      if (cropperDragRef.current) cropperDragRef.current.active = false;
                    }}
                    onPointerCancel={() => {
                      if (cropperDragRef.current) cropperDragRef.current.active = false;
                    }}
                    onWheel={(e) => {
                      if (!cropperNaturalSize) return;
                      e.preventDefault();
                      const nextZoom = Math.max(
                        1,
                        Math.min(2.5, Number((cropperZoom - e.deltaY * 0.0015).toFixed(2)))
                      );
                      setCropperZoom(nextZoom);
                      setCropperOffset((prev) =>
                        clampCropperOffset(prev, nextZoom, cropperNaturalSize)
                      );
                    }}
                    style={{
                      position: "relative",
                      width: "100%",
                      aspectRatio: "16 / 9",
                      overflow: "hidden",
                      borderRadius: 10,
                      border: "2px solid #0284C7",
                      background: "#0A192F",
                      cursor: cropperNaturalSize ? "grab" : "wait",
                      touchAction: "none",
                      userSelect: "none",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      ref={cropperImgRef}
                      src={cropperSourceUrl}
                      alt="Cover crop preview"
                      crossOrigin="anonymous"
                      draggable={false}
                      onLoad={(e) => {
                        const el = e.currentTarget;
                        setCropperNaturalSize({
                          w: el.naturalWidth || 1024,
                          h: el.naturalHeight || 1024,
                        });
                        setCropperError(null);
                      }}
                      onError={() => {
                        setCropperError("ไม่สามารถโหลดรูปปกเข้าตัวครอปได้ กรุณาตรวจสอบ URL รูปภาพ");
                      }}
                      style={{
                        position: "absolute",
                        left: "50%",
                        top: "50%",
                        width: cropperNaturalSize ? drawW : "100%",
                        height: cropperNaturalSize ? drawH : "100%",
                        maxWidth: "none",
                        objectFit: cropperNaturalSize ? undefined : "cover",
                        transform: cropperNaturalSize
                          ? `translate(calc(-50% + ${clampedX}px), calc(-50% + ${clampedY}px))`
                          : "translate(-50%, -50%)",
                        pointerEvents: "none",
                        userSelect: "none",
                      }}
                    />
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        pointerEvents: "none",
                        boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.28)",
                      }}
                    />
                  </div>
                );
              })()}

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                  background: "#F8FAFC",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid #E2E8F0",
                }}
              >
                <span style={{ fontSize: "0.78rem", fontWeight: 700, color: "#0A192F" }}>
                  ซูม ({cropperZoom.toFixed(2)}x)
                </span>
                <input
                  type="range"
                  min={1}
                  max={2.5}
                  step={0.05}
                  value={cropperZoom}
                  onChange={(e) => {
                    const nextZoom = Number(e.target.value);
                    setCropperZoom(nextZoom);
                    setCropperOffset((prev) =>
                      clampCropperOffset(prev, nextZoom, cropperNaturalSize)
                    );
                  }}
                  style={{ flex: 1, minWidth: 160, accentColor: "#0284C7" }}
                />
                <button
                  type="button"
                  disabled={cropperSaving}
                  onClick={() => {
                    setCropperZoom(1);
                    setCropperOffset({ x: 0, y: 0 });
                  }}
                  className="ta-ed-btn ta-ed-btn-outline ta-ed-btn-xs"
                >
                  <AdminIcon name="refresh" size={13} />
                  <span>รีเซ็ต</span>
                </button>
              </div>

              {cropperError && (
                <div className="ta-ed-ai-error-alert" role="alert">
                  <AdminIcon name="alert_triangle" size={15} />
                  <div style={{ flex: 1 }}>{cropperError}</div>
                </div>
              )}
            </div>

            <div className="ta-ed-preview-modal-foot">
              <button
                type="button"
                disabled={cropperSaving}
                onClick={() => setShowCoverCropper(false)}
                className="ta-ed-btn ta-ed-btn-outline"
              >
                <AdminIcon name="x" size={14} />
                <span>ยกเลิก</span>
              </button>
              <button
                type="button"
                disabled={cropperSaving || !cropperNaturalSize}
                onClick={() => void handleConfirmCoverCrop()}
                className="ta-ed-btn ta-ed-btn-primary"
              >
                <AdminIcon name="check" size={14} />
                <span>
                  {cropperSaving ? "กำลังบันทึกภาพ 16:9..." : "ยืนยันครอปและอัปเดตปก"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
