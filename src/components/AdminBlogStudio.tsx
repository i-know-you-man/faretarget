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
  replaceMarkdownH2Section,
} from "@/lib/blog-markdown";
import { auditBlogPostSeo } from "@/lib/blog-seo-audit";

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
  BlogFaqItem,
  BlogPost,
  BlogReferenceItem,
  BlogSeoAudit,
  BlogStatus,
  InfographicSpec,
} from "@/lib/blog-types";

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
    category: p.category,
    tagsText: p.tags.join(", "),
    content_markdown: p.content_markdown,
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
  };
}

function statusBadgeStyle(status: BlogStatus): React.CSSProperties {
  if (status === "published") {
    return { background: "#ECFDF5", color: "#047857", border: "1px solid #A7F3D0" };
  }
  if (status === "pending_review") {
    return { background: "#FEF3C7", color: "#92400E", border: "1px solid #FDE68A" };
  }
  if (status === "approved") {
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
  const [uploadTarget, setUploadTarget] = useState<"inline" | "cover">("inline");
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
        content_markdown: form.content_markdown,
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
          content_markdown: form.content_markdown,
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
  const [fbPostPublishAutoOpen, setFbPostPublishAutoOpen] = useState(false);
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
  const [aiRunning, setAiRunning] = useState<"rewrite" | "image_prompt" | "generate_cover" | null>(null);
  const [generatedImgPrompt, setGeneratedImgPrompt] = useState<{ imagePrompt: string; altText: string } | null>(null);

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
          content_markdown: form.content_markdown,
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
          content_markdown: form.content_markdown,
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
          content_markdown: form.content_markdown,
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

      setForm((prev) => ({
        ...prev,
        cover_image_url: finalCoverUrl,
        cover_image_alt: cleanAlt,
      }));
      setBannerMsg({ type: "ok", text: "สร้างรูปปกแบรนด์ FareTarget (1200×630) และอัปเดต URL รูปปกเรียบร้อยแล้ว กดบันทึกเพื่อเผยแพร่" });
    } catch (err) {
      setBannerMsg({ type: "err", text: err instanceof Error ? err.message : "สร้างรูปปกไม่สำเร็จ" });
    } finally {
      setAiRunning(null);
    }
  };

  const loadPosts = useCallback(async () => {
    const resp = await fetch("/api/admin/posts?status=all", { cache: "no-store" });
    if (resp.status === 401) {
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
          content_markdown: form.content_markdown,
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

  const handleUploadFile = async (file: File) => {
    const chosenAlt =
      pendingUploadAlt.trim() ||
      (uploadTarget === "cover"
        ? form.cover_image_alt.trim() || form.h1.trim() || "ภาพปกบทความ FareTarget"
        : file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));

    if (uploadTarget === "inline" && !pendingUploadAlt.trim()) {
      setBannerMsg({
        type: "err",
        text: "กรุณากรอก Alt Text สำหรับรูปภาพก่อนอัปโหลด (หรือแก้คำใน ![...] หลังแทรก)",
      });
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("slug", form.slug || form.h1 || "faretarget-blog");
      fd.append("alt", chosenAlt);

      const resp = await fetch("/api/admin/media", { method: "POST", body: fd });
      const json = (await resp.json()) as {
        url?: string;
        alt?: string;
        markdownSnippet?: string;
        error?: string;
      };
      if (!resp.ok || !json.url) {
        setBannerMsg({ type: "err", text: json.error || "อัปโหลดรูปไม่สำเร็จ" });
        return;
      }

      if (uploadTarget === "cover") {
        setForm((prev) => ({
          ...prev,
          cover_image_url: json.url!,
          cover_image_alt: prev.cover_image_alt.trim() || json.alt || chosenAlt,
        }));
        setBannerMsg({ type: "ok", text: `อัปโหลดรูปปกแล้ว (${json.url})` });
      } else {
        const snippet = `\n![${json.alt || chosenAlt}](${json.url})\n`;
        insertAtCursor(snippet);
        setBannerMsg({ type: "ok", text: "อัปโหลดรูปภาพและแทรกพร้อม Alt Text ลงในเนื้อหาแล้ว" });
      }
      setPendingUploadAlt("");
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
        await handleUploadFile(f);
      }
    }
  };

  const handleSave = async (targetStatus: BlogStatus, explicitPublishedAt?: string) => {
    setBannerMsg(null);
    if ((targetStatus === "published" || targetStatus === "approved") && !seoAudit.canPublish) {
      setBannerMsg({
        type: "err",
        text: seoAudit.errors[0] || "กรุณาแก้ไขรายการ SEO สีแดงให้ครบก่อนกด Approve & Publish",
      });
      return;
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
        category: form.category,
        tags: form.tagsText
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        content_markdown: form.content_markdown,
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
        ...(explicitPublishedAt ? { published_at: explicitPublishedAt } : {}),
      };

      const isEdit = Boolean(form.id);
      const endpoint = isEdit ? `/api/admin/posts/${form.id}` : "/api/admin/posts";
      const resp = await fetch(endpoint, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await resp.json()) as { post?: BlogPost; error?: string };
      if (!resp.ok || !json.post) {
        setBannerMsg({ type: "err", text: json.error || "บันทึกบทความไม่สำเร็จ" });
        return;
      }

      setForm(postToForm(json.post));
      setSlugOverrideUnlocked(false);
      await loadPosts();
      setBannerMsg({
        type: "ok",
        text:
          targetStatus === "published"
            ? `Approve & เผยแพร่ "${json.post.slug}" ออนไลน์เรียบร้อยแล้ว`
            : targetStatus === "approved" && explicitPublishedAt
              ? `ตั้งเวลาเผยแพร่ "${json.post.slug}" ในวันที่ ${scheduledAtInput.replace("T", " ")} น. เรียบร้อยแล้ว`
              : `บันทึกบทความสถานะ "${statusLabel(targetStatus)}" เรียบร้อยแล้ว`,
      });
      if (targetStatus === "published" && fbPostPublishAutoOpen) {
        void openFacebookQueueModal(json.post);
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
        content_markdown: form.content_markdown,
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
    const byTab = activeTab === "all" ? posts : posts.filter((p) => p.status === activeTab);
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
                  : p.status === "approved"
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
                  void handleSave("approved", iso);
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
                        checked={fbPostPublishAutoOpen}
                        onChange={(e) => setFbPostPublishAutoOpen(e.target.checked)}
                      />
                      <span>เปิดหน้าต่างส่งคิว Facebook หลัง Publish</span>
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

            <label className="ta-ed-field">
              <div className="ta-ed-field-row">
                <span className="ta-ed-field-label">Meta Description (Google Search)</span>
                <span
                  className={`ta-ed-char-cnt${
                    seoAudit.metaDescriptionOk ? " ok" : ""
                  }`}
                >
                  {form.meta_description.trim().length}/160
                </span>
              </div>
              <textarea
                ref={metaDescRef}
                rows={3}
                value={form.meta_description}
                onChange={(e) => setForm((p) => ({ ...p, meta_description: e.target.value }))}
                placeholder="สรุปเนื้อหาสั้นๆ ดึงดูดคลิกบนหน้าค้นหา Google (140–160 ตัวอักษร)"
                className="ta-ed-textarea"
              />
            </label>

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
              {studioMode === "editor" && (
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
                  <span>{saving ? "กำลังบันทึก..." : "Approve & Publish"}</span>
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
              setForm((prev) => ({ ...prev, cover_image_url: url }));
              setStudioMode("editor");
              setBannerMsg({ type: "ok", text: "นำรูปจากคลังมาใส่เป็นรูปปกแล้ว กดบันทึกเพื่ออัปเดตบทความ" });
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
                                display: "block",
                              }}
                            />
                          </div>
                        )}
                        <div className="ta-ed-cover-inputs">
                          <input
                            value={form.cover_image_url}
                            onChange={(e) => setForm((p) => ({ ...p, cover_image_url: e.target.value }))}
                            placeholder="URL รูปปก (1200×630) หรืออัปโหลดด้านล่าง..."
                            className="ta-ed-input"
                          />
                          <input
                            ref={coverAltRef}
                            value={form.cover_image_alt}
                            onChange={(e) => setForm((p) => ({ ...p, cover_image_alt: e.target.value }))}
                            placeholder="Alt Text รูปปก (สำคัญสำหรับ SEO) *"
                            className="ta-ed-input"
                          />
                        </div>
                      </div>

                      <div className="ta-ed-upload-row">
                        <input
                          value={pendingUploadAlt}
                          onChange={(e) => setPendingUploadAlt(e.target.value)}
                          placeholder="กรอก Alt Text ของรูปที่จะอัปโหลดก่อนวาง..."
                          className="ta-ed-input"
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
                    </div>

                    {/* Sticky Block Insert Toolbar */}
                    <div className="ta-ed-block-toolbar">
                      {[
                        { lbl: "+ H2", snip: "\n## หัวข้อย่อยใหม่\n" },
                        { lbl: "+ H3", snip: "\n### หัวข้อย่อยย่อย\n" },
                        {
                          lbl: "+ ตารางเทียบ",
                          snip: "\n| หัวข้อ | ตัวเลือก A | ตัวเลือก B |\n| --- | --- | --- |\n| ราคา | ... | ... |\n",
                        },
                        {
                          lbl: "+ กล่องสแกน FareTarget",
                          snip: '\n[scan origin="BKK,DMK" dest="METRO_TYO" label="เช็กราคาโตเกียว ±3 วันตอนนี้"]\n',
                        },
                        { lbl: "+ ตำแหน่ง AdSense", snip: "\n[ad]\n" },
                      ].map((tool) => (
                        <button
                          key={tool.lbl}
                          type="button"
                          onClick={() => insertAtCursor(tool.snip)}
                          className="ta-ed-block-btn"
                        >
                          {tool.lbl}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setShowYoutubeBox((v) => !v)}
                        className="ta-ed-block-btn yt"
                      >
                        <AdminIcon name="youtube" size={13} />
                        <span>+ YouTube</span>
                      </button>
                    </div>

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

                    {/* Spacious Markdown Editor */}
                    <textarea
                      ref={markdownRef}
                      rows={20}
                      value={form.content_markdown}
                      onPaste={handlePasteInEditor}
                      onChange={(e) => setForm((p) => ({ ...p, content_markdown: e.target.value }))}
                      placeholder="เริ่มเขียนเนื้อหาบทความ Markdown ที่นี่... (รองรับ Ctrl+V วางภาพ)"
                      className="ta-ed-markdown"
                    />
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
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave("draft")}
            className="ta-ed-btn ta-ed-btn-outline ta-ed-mobile-action"
          >
            <AdminIcon name="save" size={15} />
            <span>บันทึก Draft</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave("published")}
            className={`ta-ed-btn ta-ed-btn-primary ta-ed-mobile-action${
              seoAudit.canPublish ? "" : " muted"
            }`}
          >
            <AdminIcon name="check_circle" size={15} />
            <span>{saving ? "กำลังบันทึก..." : "Approve & Publish"}</span>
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
                onClick={() => setShowAiAssist(false)}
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
              /* Tab 2: Cover & 16:9 Image Prompt Tools */
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div className="ta-ed-ai-section-lbl">
                  <AdminIcon name="image" size={14} />
                  <span>คำอธิบายภาพที่ต้องการ (ไม่บังคับ)</span>
                </div>
                <textarea
                  rows={3}
                  value={aiInstruction}
                  onChange={(e) => setAiInstruction(e.target.value)}
                  placeholder="เช่น ภาพมุมสูงปีกเครื่องบินบินผ่านภูเขาไฟฟูจิยามเช้า สไตล์นิตยสาร..."
                  className="ta-ed-textarea"
                />
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    disabled={aiRunning !== null}
                    onClick={() => void handleGenerateImagePrompt()}
                    className="ta-ed-btn ta-ed-btn-navy"
                  >
                    <AdminIcon name="sparkles" size={14} />
                    <span>{aiRunning === "image_prompt" ? "กำลังคิด Prompt..." : "เจน Prompt รูป 16:9"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={aiRunning !== null}
                    onClick={() => void handleRegenerateCoverApi()}
                    className="ta-ed-btn ta-ed-btn-outline"
                  >
                    <AdminIcon name="image" size={14} />
                    <span>{aiRunning === "generate_cover" ? "กำลังเจนรูป..." : "เจนรูปปกอัตโนมัติ (Workers AI)"}</span>
                  </button>
                </div>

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
                <strong>ไม่สามารถดำเนินการผ่าน Gemini API ได้:</strong> {aiDrawerError}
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
    </div>
  );
}
