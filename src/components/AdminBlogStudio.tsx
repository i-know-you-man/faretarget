"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { upgradePostInfographicToPng } from "@/components/AdminAutomationPanel";
import { BlogArticleRenderer } from "@/components/BlogArticleRenderer";
import { BrandIcon, TargetAirLogo } from "@/components/BrandIcons";
import { extractYouTubeId } from "@/lib/blog-markdown";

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
  lang: "th" | "en";
  translation_group_id: string;
  h1: string;
  meta_title: string;
  meta_description: string;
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

function computeClientSeoAudit(f: EditorFormState): BlogSeoAudit {
  const cleanSlug = f.slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const h1Ok = f.h1.trim().length >= 8;
  const slugOk = cleanSlug.length >= 3;
  const metaTitleOk = f.meta_title.trim().length >= 10;
  const mdLen = f.meta_description.trim().length;
  const mdOk = mdLen >= 80 && mdLen <= 165;
  const h2Count = (f.content_markdown.match(/^##\s+.+$/gm) || []).length;

  let inlineImageCount = 0;
  let missingInlineAltCount = 0;
  const imgRe = /!\[([^\]]*)\]\(([^)]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = imgRe.exec(f.content_markdown || "")) !== null) {
    inlineImageCount += 1;
    if (!m[1] || !m[1].trim()) missingInlineAltCount += 1;
  }

  const hasCover = f.cover_image_url.trim().length > 0;
  const hasCoverAlt = !hasCover || f.cover_image_alt.trim().length >= 3;
  const tagsList = f.tagsText
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  const refsList = f.references_json.filter((r) => r.url.trim());

  const errors: string[] = [];
  const warnings: string[] = [];

  if (!slugOk) errors.push("ต้องมี URL Slug ภาษาอังกฤษอย่างน้อย 3 ตัวอักษร");
  if (!h1Ok) errors.push("ต้องระบุ H1 อย่างน้อย 8 ตัวอักษร");
  if (f.content_markdown.trim().length < 80) errors.push("เนื้อหายังสั้นเกินไป (< 80 ตัวอักษร)");
  if (hasCover && !hasCoverAlt) errors.push("รูปปกยังขาด Alt Text");
  if (missingInlineAltCount > 0) {
    errors.push(`มีรูปในเนื้อหา ${missingInlineAltCount} รูปที่ยังไม่มี Alt Text`);
  }

  if (!metaTitleOk) warnings.push("แนะนำตั้ง Meta Title ให้ครบ");
  if (!mdOk) warnings.push(`Meta Description ยาว ${mdLen} ตัวอักษร (แนะนำ 120–160)`);
  if (h2Count < 2) warnings.push(`ควรมีหัวข้อย่อย H2 อย่างน้อย 2 จุด (ตอนนี้ ${h2Count})`);
  if (!hasCover) warnings.push("แนะนำอัปโหลดรูปปก (1200×630)");
  if (tagsList.length === 0) warnings.push("แนะนำเพิ่ม Tags อย่างน้อย 1 คำ");
  if (refsList.length === 0) warnings.push("แนะนำเพิ่มแหล่งอ้างอิง (References)");

  return {
    hasH1: h1Ok,
    hasSlug: slugOk,
    hasMetaTitle: metaTitleOk,
    metaDescriptionLength: mdLen,
    metaDescriptionOk: mdOk,
    h2Count,
    hasMinH2: h2Count >= 2,
    hasCoverImage: hasCover,
    hasCoverAlt,
    inlineImageCount,
    missingInlineAltCount,
    hasTags: tagsList.length > 0,
    hasReferences: refsList.length > 0,
    canPublish: errors.length === 0,
    errors,
    warnings,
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
  const [studioMode, setStudioMode] = useState<"editor" | "automation" | "facebook" | "gear" | "media">("editor");
  const [queuedCount, setQueuedCount] = useState(0);
  const [activeTab, setActiveTab] = useState<"all" | BlogStatus>("all");
  const [form, setForm] = useState<EditorFormState>(EMPTY_FORM);
  const [viewMode, setViewMode] = useState<"split" | "edit" | "preview">("edit");
  const [mobileQueueOpen, setMobileQueueOpen] = useState(false);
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
  const deepLinkedRef = useRef(false);

  const seoAudit = useMemo(() => computeClientSeoAudit(form), [form]);

  useEffect(() => {
    setFactCheckReport(null);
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
        text: `🛡️ AI Fact-Check เสร็จสิ้น: คะแนนความน่าเชื่อถือ ${json.report.trustScore}/100 (${json.report.summaryTh})`,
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
  const [aiInstruction, setAiInstruction] = useState("");
  const [aiRunning, setAiRunning] = useState<"rewrite" | "image_prompt" | "generate_cover" | null>(null);
  const [generatedImgPrompt, setGeneratedImgPrompt] = useState<{ imagePrompt: string; altText: string } | null>(null);

  const handleAiRewrite = async () => {
    if (!form.content_markdown.trim()) {
      setBannerMsg({ type: "err", text: "กรุณามีเนื้อหาบทความก่อนสั่ง AI รีไรท์" });
      return;
    }
    setAiRunning("rewrite");
    setBannerMsg(null);
    try {
      const resp = await fetch("/api/admin/posts/ai-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "rewrite",
          h1: form.h1,
          meta_description: form.meta_description,
          content_markdown: form.content_markdown,
          instruction: aiInstruction.trim(),
        }),
      });
      const json = (await resp.json()) as {
        h1?: string;
        meta_description?: string;
        content_markdown?: string;
        error?: string;
      };
      if (!resp.ok || !json.content_markdown) {
        setBannerMsg({ type: "err", text: json.error || "AI รีไรท์ไม่สำเร็จ" });
        return;
      }
      setForm((prev) => ({
        ...prev,
        h1: json.h1 || prev.h1,
        meta_description: json.meta_description || prev.meta_description,
        content_markdown: json.content_markdown!,
      }));
      setBannerMsg({
        type: "ok",
        text: "🤖 AI ปรับแก้บทความลงในช่อง Editor แล้ว! ตรวจความเรียบร้อยด้านล่างแล้วกดบันทึก/Publish ได้เลยครับ",
      });
    } catch (err) {
      setBannerMsg({ type: "err", text: err instanceof Error ? err.message : "AI รีไรท์ไม่สำเร็จ" });
    } finally {
      setAiRunning(null);
    }
  };

  const handleGenerateImagePrompt = async () => {
    setAiRunning("image_prompt");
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
        error?: string;
      };
      if (!resp.ok || !json.imagePrompt) {
        setBannerMsg({ type: "err", text: json.error || "สร้าง Prompt รูปไม่สำเร็จ" });
        return;
      }
      setGeneratedImgPrompt({
        imagePrompt: json.imagePrompt,
        altText: json.altText || form.cover_image_alt,
      });
      setBannerMsg({
        type: "ok",
        text: "✨ สร้าง Prompt รูป 16:9 สำหรับ Gemini Nano Banana เรียบร้อยแล้ว! กด Copy ไปวางได้เลย",
      });
    } catch (err) {
      setBannerMsg({ type: "err", text: err instanceof Error ? err.message : "สร้าง Prompt ไม่สำเร็จ" });
    } finally {
      setAiRunning(null);
    }
  };

  const handleRegenerateCoverApi = async () => {
    const promptToUse = generatedImgPrompt?.imagePrompt || aiInstruction.trim() || form.h1;
    setAiRunning("generate_cover");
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
        setBannerMsg({ type: "err", text: json.error || "สร้างรูปปกอัตโนมัติไม่สำเร็จ" });
        return;
      }
      setForm((prev) => ({
        ...prev,
        cover_image_url: json.url!,
        cover_image_alt: prev.cover_image_alt || generatedImgPrompt?.altText || prev.h1,
      }));
      setBannerMsg({ type: "ok", text: "🖼️ สร้างรูปปกใหม่และเปลี่ยน URL รูปปกเรียบร้อยแล้ว! กดบันทึกเพื่อเผยแพร่" });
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
  }, []);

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
      await loadPosts();
      setBannerMsg({
        type: "ok",
        text:
          targetStatus === "published"
            ? `✅ Approve & เผยแพร่ "${json.post.slug}" ออนไลน์เรียบร้อยแล้ว!`
            : targetStatus === "approved" && explicitPublishedAt
              ? `⏰ ตั้งเวลาเผยแพร่ "${json.post.slug}" ในวันที่ ${scheduledAtInput.replace("T", " ")} น. เรียบร้อยแล้ว!`
              : `บันทึกบทความสถานะ "${statusLabel(targetStatus)}" เรียบร้อยแล้ว`,
      });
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
        text: `🎨 แปลง Thai Infographic เป็น PNG คมชัด (${pngUrl}) และอัปเดตบทความแล้ว`,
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
          text: `📱 ส่งแจ้งเตือนบทความเข้า LINE OA สำเร็จ (${json.result.recipients} ปลายทาง)`,
        });
      } else {
        setBannerMsg({
          type: "ok",
          text: "📱 สร้าง Flex Message สำหรับ LINE OA แล้ว (ตั้งค่า LINE_CHANNEL_ACCESS_TOKEN และ LINE_ADMIN_USER_ID เพื่อยิงเข้าแชทจริง)",
        });
      }
    } finally {
      setSendingLine(false);
    }
  };

  const visiblePosts =
    activeTab === "all" ? posts : posts.filter((p) => p.status === activeTab);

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

  return (
    <div className="ta-notion-page" style={{ minHeight: "100vh" }}>
      {/* Notion-Style Sticky Top Header (Mobile-Friendly Horizontal Nav) */}
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 30,
          background: "rgba(255,255,255,0.95)",
          backdropFilter: "blur(8px)",
          borderBottom: "1px solid #E9E9E7",
          marginBottom: 14,
        }}
      >
        <div
          className="ta-container"
          style={{
            maxWidth: 1320,
            padding: "10px 16px",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <Link href="/" style={{ display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none", color: "#37352F", fontWeight: 800, fontSize: "0.95rem" }}>
                <TargetAirLogo size={24} />
                <span>FareTarget</span>
              </Link>
              <span style={{ color: "#CBD5E1" }}>/</span>
              <span style={{ fontWeight: 700, fontSize: "0.86rem", color: "#37352F" }}>
                Blog Workspace
              </span>
              <span
                style={{
                  background: storageMode === "supabase" ? "#ECFDF5" : "#FEF3C7",
                  color: storageMode === "supabase" ? "#047857" : "#92400E",
                  border: storageMode === "supabase" ? "1px solid #A7F3D0" : "1px solid #FDE68A",
                  padding: "2px 8px",
                  borderRadius: 999,
                  fontSize: "0.68rem",
                  fontWeight: 700,
                }}
              >
                {storageMode === "supabase" ? "Supabase" : "Local"}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Link
                href="/blog"
                target="_blank"
                style={{
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  color: "#475569",
                  textDecoration: "none",
                  padding: "5px 10px",
                  borderRadius: 8,
                  border: "1px solid #E9E9E7",
                  background: "#FFFFFF",
                }}
              >
                ↗ ดูหน้า /blog
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                style={{
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  color: "#64748B",
                  padding: "5px 10px",
                  borderRadius: 8,
                  border: "1px solid #E9E9E7",
                  background: "#F7F6F3",
                  cursor: "pointer",
                }}
              >
                ออก
              </button>
            </div>
          </div>

          <div className="ta-notion-nav-scroll">
            <button
              type="button"
              onClick={() => setStudioMode("editor")}
              style={{
                padding: "6px 12px",
                borderRadius: 8,
                fontWeight: 700,
                fontSize: "0.8rem",
                whiteSpace: "nowrap",
                cursor: "pointer",
                border: studioMode === "editor" ? "1px solid #37352F" : "1px solid #E9E9E7",
                background: studioMode === "editor" ? "#37352F" : "#FFFFFF",
                color: studioMode === "editor" ? "#FFFFFF" : "#37352F",
              }}
            >
              📝 บทความ ({counts.all})
            </button>
            <button
              type="button"
              onClick={() => setStudioMode("automation")}
              style={{
                padding: "6px 12px",
                borderRadius: 8,
                fontWeight: 700,
                fontSize: "0.8rem",
                whiteSpace: "nowrap",
                cursor: "pointer",
                border: studioMode === "automation" ? "1px solid #4338CA" : "1px solid #E9E9E7",
                background: studioMode === "automation" ? "#EEF2FF" : "#FFFFFF",
                color: studioMode === "automation" ? "#4338CA" : "#37352F",
              }}
            >
              🤖 AI วิจัยบทความ ({queuedCount})
            </button>
            <button
              type="button"
              onClick={() => setStudioMode("facebook")}
              style={{
                padding: "6px 12px",
                borderRadius: 8,
                fontWeight: 700,
                fontSize: "0.8rem",
                whiteSpace: "nowrap",
                cursor: "pointer",
                border: studioMode === "facebook" ? "1px solid #1D4ED8" : "1px solid #E9E9E7",
                background: studioMode === "facebook" ? "#EFF6FF" : "#FFFFFF",
                color: studioMode === "facebook" ? "#1D4ED8" : "#37352F",
              }}
            >
              📣 Facebook & ตารางโพสต์
            </button>
            <button
              type="button"
              onClick={() => setStudioMode("gear")}
              style={{
                padding: "6px 12px",
                borderRadius: 8,
                fontWeight: 700,
                fontSize: "0.8rem",
                whiteSpace: "nowrap",
                cursor: "pointer",
                border: studioMode === "gear" ? "1px solid #047857" : "1px solid #E9E9E7",
                background: studioMode === "gear" ? "#ECFDF5" : "#FFFFFF",
                color: studioMode === "gear" ? "#047857" : "#37352F",
              }}
            >
              🎒 Travel Gear
            </button>
            <button
              type="button"
              onClick={() => setStudioMode("media")}
              style={{
                padding: "6px 12px",
                borderRadius: 8,
                fontWeight: 700,
                fontSize: "0.8rem",
                whiteSpace: "nowrap",
                cursor: "pointer",
                border: studioMode === "media" ? "1px solid #0284C7" : "1px solid #E9E9E7",
                background: studioMode === "media" ? "#F0F9FF" : "#FFFFFF",
                color: studioMode === "media" ? "#0284C7" : "#37352F",
              }}
            >
              🖼️ คลังรูปภาพ
            </button>
            <button
              type="button"
              onClick={() => {
                setStudioMode("editor");
                setForm(EMPTY_FORM);
                setBannerMsg(null);
                setLineFlexPreview(null);
              }}
              style={{
                padding: "6px 12px",
                borderRadius: 8,
                fontWeight: 800,
                fontSize: "0.8rem",
                whiteSpace: "nowrap",
                cursor: "pointer",
                border: "1px solid #A7F3D0",
                background: "#ECFDF5",
                color: "#065F46",
              }}
            >
              + เขียนบทความใหม่
            </button>
          </div>
        </div>
      </header>

      <main className="ta-admin-main" style={{ maxWidth: 1320, margin: "0 auto", padding: "0 18px 48px" }}>
        {bannerMsg && (
          <div
            style={{
              marginBottom: 14,
              padding: "11px 16px",
              borderRadius: 12,
              fontWeight: 700,
              fontSize: "0.86rem",
              background: bannerMsg.type === "ok" ? "#ECFDF5" : "#FEF2F2",
              border: bannerMsg.type === "ok" ? "1px solid #A7F3D0" : "1px solid #FECACA",
              color: bannerMsg.type === "ok" ? "#065F46" : "#B91C1C",
            }}
          >
            {bannerMsg.text}
          </div>
        )}

        {lineFlexPreview && (
          <details
            style={{
              marginBottom: 14,
              background: "#FFFFFF",
              border: "1px solid #CBD5E1",
              borderRadius: 12,
              padding: "10px 14px",
              fontSize: "0.78rem",
            }}
          >
            <summary style={{ cursor: "pointer", fontWeight: 700, color: "#047857" }}>
              📱 ตัวอย่าง LINE OA Flex Message สำหรับบทความนี้ (คลิกเพื่อดู/พับ)
            </summary>
            <pre
              style={{
                margin: "8px 0 0",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                fontSize: "0.72rem",
                color: "#334155",
              }}
            >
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
              setBannerMsg({ type: "ok", text: "✅ นำรูปจากคลังมาใส่เป็นรูปปกแล้ว กดบันทึกเพื่ออัปเดตบทความ" });
            }}
            onInsertIntoMarkdown={(url, alt) => {
              setForm((prev) => ({
                ...prev,
                content_markdown: `${prev.content_markdown.trimEnd()}\n\n![${alt}](${url})\n`,
              }));
              setStudioMode("editor");
              setBannerMsg({ type: "ok", text: "✅ แทรกรูปจากคลังลงท้ายเนื้อหาบทความแล้ว กดบันทึกเพื่ออัปเดต" });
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
        <div className="ta-admin-studio-grid">
          {/* MOBILE QUEUE TOGGLE */}
          <button
            type="button"
            className="ta-notion-mobile-queue-btn"
            onClick={() => setMobileQueueOpen((v) => !v)}
            style={{
              width: "100%",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              background: "#FFFFFF",
              border: "1px solid #E9E9E7",
              borderRadius: 10,
              padding: "10px 14px",
              fontSize: "0.84rem",
              fontWeight: 700,
              color: "#37352F",
              cursor: "pointer",
            }}
          >
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              📂 คิวบทความ ({counts.all}) • {form.h1 || "เลือกบทความ"}
            </span>
            <span style={{ flexShrink: 0, color: "#64748B" }}>
              {mobileQueueOpen ? "▲ ซ่อน" : "▼ เปลี่ยน"}
            </span>
          </button>

          {/* LEFT SIDEBAR: ARTICLE QUEUE (Always visible on desktop, collapsible on mobile) */}
          <aside
            className={mobileQueueOpen ? "ta-notion-sidebar" : "ta-notion-sidebar ta-notion-sidebar-desktop"}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div style={{ fontWeight: 800, fontSize: "0.94rem", color: "#0A192F" }}>
              คิวบทความ ({counts.all})
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {(
                [
                  { k: "all", lbl: `ทั้งหมด (${counts.all})` },
                  { k: "pending_review", lbl: `รอตรวจ (${counts.pending_review})` },
                  { k: "draft", lbl: `ร่าง (${counts.draft})` },
                  { k: "published", lbl: `ออนไลน์ (${counts.published})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.k}
                  type="button"
                  onClick={() => setActiveTab(tab.k)}
                  style={{
                    padding: "5px 10px",
                    borderRadius: 999,
                    fontSize: "0.74rem",
                    fontWeight: 700,
                    cursor: "pointer",
                    border: activeTab === tab.k ? "1.5px solid #0A192F" : "1px solid #CBD5E1",
                    background: activeTab === tab.k ? "#0A192F" : "#F8FAFC",
                    color: activeTab === tab.k ? "#FFFFFF" : "#334155",
                  }}
                >
                  {tab.lbl}
                </button>
              ))}
            </div>

            <div className="ta-admin-queue-list">
              {visiblePosts.map((p) => {
                const selected = form.id === p.id;
                return (
                  <div
                    key={p.id}
                    style={{
                      border: selected ? "2px solid #0284C7" : "1px solid #E2E8F0",
                      background: selected ? "#F0F9FF" : "#FFFFFF",
                      borderRadius: 12,
                      padding: 10,
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                      <span
                        style={{
                          ...statusBadgeStyle(p.status),
                          fontSize: "0.68rem",
                          fontWeight: 800,
                          padding: "2px 7px",
                          borderRadius: 999,
                        }}
                      >
                        {statusLabel(p.status)}
                      </span>
                      {p.ai_generated && (
                        <span
                          style={{
                            fontSize: "0.66rem",
                            fontWeight: 800,
                            background: "#F3E8FF",
                            color: "#6B21A8",
                            padding: "2px 6px",
                            borderRadius: 999,
                          }}
                        >
                          AI Draft
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setForm(postToForm(p));
                        setBannerMsg(null);
                        setMobileQueueOpen(false);
                      }}
                      style={{
                        background: "transparent",
                        border: "none",
                        padding: 0,
                        textAlign: "left",
                        fontWeight: 700,
                        fontSize: "0.84rem",
                        color: "#0A192F",
                        cursor: "pointer",
                        lineHeight: 1.38,
                      }}
                    >
                      {p.h1 || "(ไม่มีชื่อบทความ)"}
                    </button>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.7rem", color: "#64748B" }}>
                      <span>
                        <strong style={{ color: p.lang === "en" ? "#0284C7" : "#0F172A" }}>
                          [{p.lang === "en" ? "EN" : "TH"}]
                        </strong>{" "}
                        /{p.lang === "en" ? `en/blog/${p.slug}` : `blog/${p.slug}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleDelete(p.id)}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "#DC2626",
                          cursor: "pointer",
                          fontWeight: 700,
                          fontSize: "0.7rem",
                        }}
                      >
                        ลบ
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* RIGHT WORKSPACE: EDITOR + LIVE PREVIEW */}
          <section style={{ display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
            {/* Top Action + SEO Audit Bar */}
            <div
              style={{
                background: "#FFFFFF",
                border: "1px solid #E2E8F0",
                borderRadius: 16,
                padding: "14px 18px",
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                <div style={{ display: "inline-flex", flexWrap: "wrap", maxWidth: "100%", gap: 4, background: "#F7F6F3", padding: 4, borderRadius: 10, border: "1px solid #E9E9E7" }}>
                  {(
                    [
                      { k: "edit", lbl: "📝 แก้ไขบทความ" },
                      { k: "preview", lbl: "👁️ ดูตัวอย่างหน้าจริง" },
                      { k: "split", lbl: "Split (คู่กัน)" },
                    ] as const
                  ).map((vm) => (
                    <button
                      key={vm.k}
                      type="button"
                      onClick={() => setViewMode(vm.k)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: 8,
                        border: "none",
                        fontSize: "0.8rem",
                        fontWeight: 700,
                        cursor: "pointer",
                        background: viewMode === vm.k ? "#FFFFFF" : "transparent",
                        color: viewMode === vm.k ? "#0A192F" : "#475569",
                        boxShadow: viewMode === vm.k ? "0 1px 4px rgba(0,0,0,0.08)" : "none",
                      }}
                    >
                      {vm.lbl}
                    </button>
                  ))}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  {form.status === "published" && form.slug && (
                    <Link
                      href={form.lang === "en" ? `/en/blog/${form.slug}` : `/blog/${form.slug}`}
                      target="_blank"
                      style={{
                        color: "#0284C7",
                        fontSize: "0.82rem",
                        fontWeight: 700,
                        textDecoration: "none",
                        padding: "7px 10px",
                      }}
                    >
                      เปิดหน้าจริง {form.lang === "en" ? `/en/blog/${form.slug}` : `/blog/${form.slug}`} ↗
                    </Link>
                  )}
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave("draft")}
                    style={{
                      background: "#FFFFFF",
                      color: "#0F172A",
                      border: "1.5px solid #CBD5E1",
                      borderRadius: 10,
                      padding: "8px 14px",
                      fontWeight: 700,
                      fontSize: "0.82rem",
                      cursor: "pointer",
                    }}
                  >
                    บันทึก Draft
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave("pending_review")}
                    style={{
                      background: "#FEF3C7",
                      color: "#92400E",
                      border: "1.5px solid #FCD34D",
                      borderRadius: 10,
                      padding: "8px 14px",
                      fontWeight: 700,
                      fontSize: "0.82rem",
                      cursor: "pointer",
                    }}
                  >
                    ส่งคิวรอตรวจ
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAiAssist((v) => !v)}
                    style={{
                      background: showAiAssist ? "#0F172A" : "#F8FAFC",
                      color: showAiAssist ? "#FFFFFF" : "#0F172A",
                      border: "1.5px solid #94A3B8",
                      borderRadius: 10,
                      padding: "8px 14px",
                      fontWeight: 800,
                      fontSize: "0.82rem",
                      cursor: "pointer",
                    }}
                  >
                    🤖 AI แก้ไข / Prompt รูป
                  </button>
                  <button
                    type="button"
                    disabled={factChecking}
                    onClick={() => void handleRunFactCheck()}
                    style={{
                      background: "#EFF6FF",
                      color: "#1D4ED8",
                      border: "1.5px solid #93C5FD",
                      borderRadius: 10,
                      padding: "8px 14px",
                      fontWeight: 800,
                      fontSize: "0.82rem",
                      cursor: factChecking ? "wait" : "pointer",
                    }}
                  >
                    {factChecking ? "⏳ กำลังตรวจ..." : "🛡️ AI Fact-Check"}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave("published")}
                    style={{
                      background: seoAudit.canPublish ? "#10B981" : "#94A3B8",
                      color: "#FFFFFF",
                      border: "none",
                      borderRadius: 10,
                      padding: "8px 16px",
                      fontWeight: 800,
                      fontSize: "0.84rem",
                      cursor: "pointer",
                      boxShadow: seoAudit.canPublish ? "0 4px 12px rgba(16,185,129,0.28)" : "none",
                    }}
                  >
                    {saving ? "กำลังบันทึก..." : "✅ Approve & Publish"}
                  </button>
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      background: "#F5F3FF",
                      border: "1.5px solid #C4B5FD",
                      borderRadius: 10,
                      padding: "4px 8px",
                    }}
                  >
                    <input
                      type="datetime-local"
                      value={scheduledAtInput}
                      onChange={(e) => setScheduledAtInput(e.target.value)}
                      aria-label="วันเวลาตั้ง Publish (เวลาไทย)"
                      style={{
                        border: "none",
                        background: "transparent",
                        fontSize: "0.78rem",
                        fontWeight: 700,
                        color: "#4C1D95",
                      }}
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        if (!scheduledAtInput) return;
                        const iso = new Date(`${scheduledAtInput}:00+07:00`).toISOString();
                        void handleSave("approved", iso);
                      }}
                      style={{
                        background: "#7C3AED",
                        color: "#FFFFFF",
                        border: "none",
                        borderRadius: 7,
                        padding: "5px 10px",
                        fontWeight: 800,
                        fontSize: "0.76rem",
                        cursor: "pointer",
                      }}
                    >
                      ⏰ ตั้งเวลา Publish
                    </button>
                  </div>
                  {form.infographic_json && form.id && (
                    <button
                      type="button"
                      disabled={convertingPng}
                      onClick={() => void handleConvertInfographicPng()}
                      style={{
                        background: "#EEF2FF",
                        color: "#4338CA",
                        border: "1.5px solid #C7D2FE",
                        borderRadius: 10,
                        padding: "8px 12px",
                        fontWeight: 700,
                        fontSize: "0.78rem",
                        cursor: "pointer",
                      }}
                    >
                      {convertingPng ? "กำลังสร้าง PNG..." : "🎨 แปลง Infographic เป็น PNG"}
                    </button>
                  )}
                  {form.id && (
                    <button
                      type="button"
                      disabled={sendingLine}
                      onClick={() => void handleSendLineNotification()}
                      style={{
                        background: "#ECFDF5",
                        color: "#065F46",
                        border: "1.5px solid #A7F3D0",
                        borderRadius: 10,
                        padding: "8px 12px",
                        fontWeight: 700,
                        fontSize: "0.78rem",
                        cursor: "pointer",
                      }}
                    >
                      {sendingLine ? "กำลังส่ง LINE..." : "📱 ส่งแจ้งเตือน LINE OA"}
                    </button>
                  )}
                </div>
              </div>

              {/* Real-time SEO Health Pills */}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: "0.75rem" }}>
                <span style={{ fontWeight: 800, color: "#475569" }}>SEO Checklist:</span>
                {[
                  { ok: seoAudit.hasH1, lbl: "H1" },
                  { ok: seoAudit.hasSlug, lbl: "URL Slug" },
                  { ok: seoAudit.metaDescriptionOk, lbl: `Meta Desc (${seoAudit.metaDescriptionLength}/160)` },
                  { ok: seoAudit.hasMinH2, lbl: `H2 (${seoAudit.h2Count})` },
                  { ok: seoAudit.hasCoverImage && seoAudit.hasCoverAlt, lbl: "Cover + Alt" },
                  { ok: seoAudit.missingInlineAltCount === 0, lbl: `Inline Alts (${seoAudit.inlineImageCount})` },
                  { ok: seoAudit.hasTags, lbl: "Tags" },
                  { ok: seoAudit.hasReferences, lbl: "References" },
                ].map((chk, idx) => (
                  <span
                    key={idx}
                    style={{
                      padding: "3px 9px",
                      borderRadius: 999,
                      fontWeight: 700,
                      background: chk.ok ? "#ECFDF5" : "#FFFBEB",
                      color: chk.ok ? "#047857" : "#B45309",
                      border: chk.ok ? "1px solid #A7F3D0" : "1px solid #FDE68A",
                    }}
                  >
                    {chk.ok ? "✓" : "!"} {chk.lbl}
                  </span>
                ))}
              </div>

              {seoAudit.errors.length > 0 && (
                <div style={{ fontSize: "0.78rem", color: "#B91C1C", fontWeight: 700 }}>
                  ⚠️ ต้องแก้ไขก่อน Publish: {seoAudit.errors.join(" • ")}
                </div>
              )}

              {/* AI Fact-Check Report Card */}
              {factCheckReport && (
                <div
                  style={{
                    marginTop: 4,
                    padding: "12px 14px",
                    borderRadius: 12,
                    background:
                      factCheckReport.overallVerdict === "pass"
                        ? "#F0FDF4"
                        : factCheckReport.overallVerdict === "fail"
                          ? "#FEF2F2"
                          : "#FFFBEB",
                    border:
                      factCheckReport.overallVerdict === "pass"
                        ? "1px solid #86EFAC"
                        : factCheckReport.overallVerdict === "fail"
                          ? "1px solid #FECACA"
                          : "1px solid #FDE68A",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    fontSize: "0.78rem",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <strong style={{ fontSize: "0.84rem", color: "#0F172A" }}>
                        🛡️ ผลตรวจ AI Fact-Check: {factCheckReport.trustScore}/100
                      </strong>
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: 999,
                          fontWeight: 700,
                          fontSize: "0.7rem",
                          background: "#FFFFFF",
                          border: "1px solid #CBD5E1",
                          color: "#334155",
                        }}
                      >
                        {factCheckReport.mode === "gemini_search"
                          ? "Gemini + Google Search Grounding"
                          : factCheckReport.mode === "gemini_only"
                            ? "Gemini AI + FareTarget Benchmark"
                            : "FareTarget Benchmark Check"}
                      </span>
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: 999,
                          fontWeight: 700,
                          fontSize: "0.7rem",
                          background: factCheckReport.benchmarkSource === "travelpayouts_live" ? "#DCFCE7" : "#FEF3C7",
                          color: factCheckReport.benchmarkSource === "travelpayouts_live" ? "#166534" : "#92400E",
                        }}
                      >
                        {factCheckReport.benchmarkSource === "travelpayouts_live" ? "Live Fare Cache" : "Demo / No Live Fare"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFactCheckReport(null)}
                      style={{ background: "transparent", border: "none", color: "#64748B", cursor: "pointer", fontWeight: 700 }}
                    >
                      ✕ ปิด
                    </button>
                  </div>

                  <div style={{ color: "#1E293B", fontWeight: 600 }}>{factCheckReport.summaryTh}</div>

                  {factCheckReport.claims.length > 0 && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {factCheckReport.claims.map((c, i) => (
                        <div
                          key={i}
                          style={{
                            background: "#FFFFFF",
                            border: "1px solid #E2E8F0",
                            borderRadius: 8,
                            padding: "8px 10px",
                            display: "flex",
                            flexDirection: "column",
                            gap: 2,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <span
                              style={{
                                fontWeight: 800,
                                fontSize: "0.7rem",
                                padding: "1px 7px",
                                borderRadius: 999,
                                background:
                                  c.status === "verified"
                                    ? "#DCFCE7"
                                    : c.status === "inaccurate"
                                      ? "#FEE2E2"
                                      : "#FEF3C7",
                                color:
                                  c.status === "verified"
                                    ? "#166534"
                                    : c.status === "inaccurate"
                                      ? "#991B1B"
                                      : "#92400E",
                              }}
                            >
                              {c.status === "verified" ? "✅ ตรง/ยืนยันแล้ว" : c.status === "inaccurate" ? "🔴 คลาดเคลื่อน" : "⚠️ ควรเช็กเพิ่ม"}
                            </span>
                            <span style={{ fontWeight: 700, color: "#0F172A" }}>{c.claim}</span>
                          </div>
                          <div style={{ color: "#475569" }}>{c.reason}</div>
                          {c.suggestedFix && (
                            <div style={{ color: "#1D4ED8", fontWeight: 600 }}>💡 แนะนำแก้เป็น: {c.suggestedFix}</div>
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

              {/* AI Rewrite & Image Prompt Panel */}
              {showAiAssist && (
                <div
                  style={{
                    marginTop: 4,
                    padding: "14px 16px",
                    borderRadius: 12,
                    background: "#F8FAFC",
                    border: "1.5px solid #CBD5E1",
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                    fontSize: "0.8rem",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                    <strong style={{ color: "#0F172A", fontSize: "0.86rem" }}>
                      🤖 สั่ง AI ปรับแก้บทความนี้ / สร้าง Prompt รูป 16:9 (Gemini 3.5 Flash Lite)
                    </strong>
                    <button
                      type="button"
                      onClick={() => setShowAiAssist(false)}
                      style={{ background: "transparent", border: "none", color: "#64748B", cursor: "pointer", fontWeight: 700 }}
                    >
                      ✕ ปิด
                    </button>
                  </div>

                  <input
                    type="text"
                    value={aiInstruction}
                    onChange={(e) => setAiInstruction(e.target.value)}
                    placeholder="พิมพ์คำสั่งให้ AI เช่น: แปลและเรียบเรียงหัวข้อที่ 1 เป็นภาษาไทยทั้งหมด หรือ ขอ Prompt รูปปราสาทโอซาก้ายามเย็น..."
                    style={{
                      width: "100%",
                      borderRadius: 9,
                      border: "1px solid #94A3B8",
                      padding: "9px 12px",
                      fontSize: "0.82rem",
                      background: "#FFFFFF",
                    }}
                  />

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      disabled={aiRunning !== null}
                      onClick={() => void handleAiRewrite()}
                      style={{
                        background: "#0284C7",
                        color: "#FFFFFF",
                        border: "none",
                        borderRadius: 9,
                        padding: "8px 14px",
                        fontWeight: 800,
                        fontSize: "0.8rem",
                        cursor: aiRunning !== null ? "wait" : "pointer",
                      }}
                    >
                      {aiRunning === "rewrite" ? "⏳ AI กำลังรีไรท์..." : "✍️ สั่ง AI รีไรท์ / อัปเดตบทความนี้"}
                    </button>
                    <button
                      type="button"
                      disabled={aiRunning !== null}
                      onClick={() => void handleGenerateImagePrompt()}
                      style={{
                        background: "#7C3AED",
                        color: "#FFFFFF",
                        border: "none",
                        borderRadius: 9,
                        padding: "8px 14px",
                        fontWeight: 800,
                        fontSize: "0.8rem",
                        cursor: aiRunning !== null ? "wait" : "pointer",
                      }}
                    >
                      {aiRunning === "image_prompt" ? "⏳ กำลังคิด Prompt..." : "✨ เจน Prompt รูป 16:9 (สำหรับ Gemini ฟรี)"}
                    </button>
                    <button
                      type="button"
                      disabled={aiRunning !== null}
                      onClick={() => void handleRegenerateCoverApi()}
                      style={{
                        background: "#ECFDF5",
                        color: "#065F46",
                        border: "1px solid #A7F3D0",
                        borderRadius: 9,
                        padding: "8px 12px",
                        fontWeight: 700,
                        fontSize: "0.78rem",
                        cursor: aiRunning !== null ? "wait" : "pointer",
                      }}
                    >
                      {aiRunning === "generate_cover" ? "⏳ กำลังเจนรูป..." : "🖼️ เจนรูปปกอัตโนมัติ (Workers AI)"}
                    </button>
                  </div>

                  {generatedImgPrompt && (
                    <div
                      style={{
                        background: "#FFFFFF",
                        border: "1px solid #DDD6FE",
                        borderRadius: 10,
                        padding: "10px 12px",
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                      }}
                    >
                      <div style={{ fontWeight: 800, color: "#5B21B6", fontSize: "0.78rem" }}>
                        Prompt สำหรับวางใน Gemini Nano Banana (16:9 • No Text):
                      </div>
                      <div style={{ fontSize: "0.78rem", color: "#1E293B", lineHeight: 1.5, background: "#F5F3FF", padding: "8px 10px", borderRadius: 8 }}>
                        {generatedImgPrompt.imagePrompt}
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "#475569" }}>
                        <strong>Alt Text แนะนำ:</strong> {generatedImgPrompt.altText}
                      </div>
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 2 }}>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard.writeText(generatedImgPrompt.imagePrompt);
                            setBannerMsg({ type: "ok", text: "📋 คัดลอก Prompt รูป 16:9 แล้ว! นำไปวางใน Gemini ได้เลย" });
                          }}
                          style={{
                            background: "#5B21B6",
                            color: "#FFFFFF",
                            border: "none",
                            borderRadius: 7,
                            padding: "6px 12px",
                            fontSize: "0.75rem",
                            fontWeight: 800,
                            cursor: "pointer",
                          }}
                        >
                          📋 คัดลอก Prompt
                        </button>
                        <a
                          href="https://gemini.google.com/app"
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            background: "#EFF6FF",
                            color: "#1D4ED8",
                            border: "1px solid #BFDBFE",
                            borderRadius: 7,
                            padding: "6px 12px",
                            fontSize: "0.75rem",
                            fontWeight: 700,
                            textDecoration: "none",
                          }}
                        >
                          ↗ เปิดหน้าเว็บ Gemini (เจนรูปฟรี)
                        </a>
                        {generatedImgPrompt.altText && (
                          <button
                            type="button"
                            onClick={() => {
                              setForm((prev) => ({ ...prev, cover_image_alt: generatedImgPrompt.altText }));
                              setBannerMsg({ type: "ok", text: "✅ นำ Alt Text ภาษาไทยไปใส่ในช่อง Alt Text รูปปกแล้ว" });
                            }}
                            style={{
                              background: "#F1F5F9",
                              color: "#0F172A",
                              border: "1px solid #CBD5E1",
                              borderRadius: 7,
                              padding: "6px 12px",
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            📝 ใช้ Alt Text นี้กับรูปปก
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Editor & Preview Grid */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  viewMode === "split" ? "repeat(auto-fit, minmax(min(100%, 340px), 1fr))" : "minmax(0, 1fr)",
                gap: 16,
                alignItems: "start",
              }}
            >
              {/* EDITOR PANE */}
              {viewMode !== "preview" && (
                <div
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid #E2E8F0",
                    borderRadius: 16,
                    padding: 16,
                    display: "flex",
                    flexDirection: "column",
                    gap: 12,
                    minWidth: 0,
                  }}
                >
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700, minWidth: 0 }}>
                      <span>หัวข้อหลักบทความ (H1) *</span>
                      <input
                        value={form.h1}
                        onChange={(e) => setForm((p) => ({ ...p, h1: e.target.value }))}
                        placeholder="เช่น นาริตะ vs ฮาเนดะ ลงสนามบินไหนคุ้มกว่า?"
                        style={{ width: "100%", minWidth: 0, padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                      />
                    </label>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700, minWidth: 0 }}>
                      <span>URL Slug (a-z, -) *</span>
                      <input
                        value={form.slug}
                        onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                        placeholder="narita-vs-haneda"
                        style={{ width: "100%", minWidth: 0, padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                      />
                    </label>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10 }}>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700, minWidth: 0 }}>
                      <span>Meta Title</span>
                      <input
                        value={form.meta_title}
                        onChange={(e) => setForm((p) => ({ ...p, meta_title: e.target.value }))}
                        placeholder="Title บน Google Search"
                        style={{ width: "100%", minWidth: 0, padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                      />
                    </label>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700, minWidth: 0 }}>
                      <span>Tags (คั่นด้วยลูกน้ำ)</span>
                      <input
                        value={form.tagsText}
                        onChange={(e) => setForm((p) => ({ ...p, tagsText: e.target.value }))}
                        placeholder="โตเกียว, ญี่ปุ่น, ทริคจองตั๋ว"
                        style={{ width: "100%", minWidth: 0, padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                      />
                    </label>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700, minWidth: 0 }}>
                      <span>หมวดหมู่</span>
                      <select
                        value={form.category}
                        onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                        style={{ width: "100%", minWidth: 0, padding: "8px 8px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                      >
                        <option value="airport-compare">เทียบสนามบิน</option>
                        <option value="deals-tips">ทริคจองตั๋วถูก</option>
                        <option value="guides">คู่มือเดินทาง</option>
                        <option value="news">ข่าว & โปร</option>
                      </select>
                    </label>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700, minWidth: 0 }}>
                      <span>ภาษาบทความ (Route)</span>
                      <select
                        value={form.lang}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            lang: e.target.value === "en" ? "en" : "th",
                          }))
                        }
                        style={{ width: "100%", minWidth: 0, padding: "8px 8px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                      >
                        <option value="th">🇹🇭 ไทย (/blog/...)</option>
                        <option value="en">🇬🇧 English (/en/blog/...)</option>
                      </select>
                    </label>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700, minWidth: 0 }}>
                      <span>Translation Group ID (คู่แปล hreflang)</span>
                      <input
                        value={form.translation_group_id}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, translation_group_id: e.target.value }))
                        }
                        placeholder="UUID เดียวกันระหว่าง TH ↔ EN (ไม่บังคับ)"
                        style={{ width: "100%", minWidth: 0, padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                      />
                    </label>
                  </div>

                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
                    <span>Meta Description (แนะนำ 120–160 ตัวอักษร)</span>
                    <textarea
                      rows={2}
                      value={form.meta_description}
                      onChange={(e) => setForm((p) => ({ ...p, meta_description: e.target.value }))}
                      placeholder="สรุปเนื้อหาสั้นๆ ดึงดูดคลิกบนหน้าค้นหา Google"
                      style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1", resize: "vertical" }}
                    />
                  </label>

                  {/* Cover Image + Alt Text */}
                  <div style={{ background: "#F8FAFC", border: "1px solid #E2E8F0", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
                    <div className="ta-admin-2col">
                      <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.76rem", fontWeight: 700, minWidth: 0 }}>
                        <span>URL รูปปก (1200×630)</span>
                        <input
                          value={form.cover_image_url}
                          onChange={(e) => setForm((p) => ({ ...p, cover_image_url: e.target.value }))}
                          placeholder="/blog-covers/nrt-vs-hnd.svg หรือ URL จาก Upload"
                          style={{ width: "100%", padding: "7px 9px", borderRadius: 8, border: "1px solid #CBD5E1", background: "#FFFFFF" }}
                        />
                      </label>
                      <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.76rem", fontWeight: 700, minWidth: 0 }}>
                        <span>Alt Text รูปปก (สำคัญสำหรับ SEO) *</span>
                        <input
                          value={form.cover_image_alt}
                          onChange={(e) => setForm((p) => ({ ...p, cover_image_alt: e.target.value }))}
                          placeholder="คำอธิบายรูปภาพปกภาษาไทย..."
                          style={{ width: "100%", padding: "7px 9px", borderRadius: 8, border: "1px solid #CBD5E1", background: "#FFFFFF" }}
                        />
                      </label>
                    </div>
                  </div>

                  {/* Drag & Drop Media Upload Zone */}
                  <div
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
                    style={{
                      border: dragOver ? "2px dashed #0284C7" : "1.5px dashed #94A3B8",
                      background: dragOver ? "#F0F9FF" : "#F8FAFC",
                      borderRadius: 12,
                      padding: 12,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      <span style={{ fontSize: "0.78rem", fontWeight: 800, color: "#0A192F" }}>
                        🖼️ อัปโหลดรูปภาพ / Infographic (ลากไฟล์มาวาง หรือ Ctrl+V ในช่องเนื้อหา)
                      </span>
                      <div style={{ display: "inline-flex", gap: 6, fontSize: "0.74rem" }}>
                        <label style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <input
                            type="radio"
                            checked={uploadTarget === "inline"}
                            onChange={() => setUploadTarget("inline")}
                          />
                          <span>แทรกในเนื้อหา</span>
                        </label>
                        <label style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <input
                            type="radio"
                            checked={uploadTarget === "cover"}
                            onChange={() => setUploadTarget("cover")}
                          />
                          <span>ตั้งเป็นรูปปก</span>
                        </label>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <input
                        value={pendingUploadAlt}
                        onChange={(e) => setPendingUploadAlt(e.target.value)}
                        placeholder="กรอก Alt Text ของรูปที่จะอัปโหลดก่อนวาง..."
                        style={{ flex: 1, minWidth: "min(100%, 180px)", padding: "7px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: "0.8rem", background: "#FFFFFF" }}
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
                        style={{
                          background: "#0284C7",
                          color: "#FFFFFF",
                          border: "none",
                          borderRadius: 8,
                          padding: "7px 14px",
                          fontWeight: 700,
                          fontSize: "0.8rem",
                          cursor: "pointer",
                        }}
                      >
                        {uploading ? "กำลังอัปโหลด..." : "เลือกไฟล์ภาพ"}
                      </button>
                    </div>
                  </div>

                  {/* Markdown Toolbar */}
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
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
                        style={{
                          background: "#F1F5F9",
                          color: "#0F172A",
                          border: "1px solid #CBD5E1",
                          borderRadius: 8,
                          padding: "5px 10px",
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {tool.lbl}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setShowYoutubeBox((v) => !v)}
                      style={{
                        background: "#FEF2F2",
                        color: "#B91C1C",
                        border: "1px solid #FECACA",
                        borderRadius: 8,
                        padding: "5px 10px",
                        fontSize: "0.75rem",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      + แทรกวิดีโอ YouTube
                    </button>
                  </div>

                  {showYoutubeBox && (
                    <div style={{ display: "flex", gap: 8, background: "#FEF2F2", padding: 10, borderRadius: 10 }}>
                      <input
                        value={youtubeDraftUrl}
                        onChange={(e) => setYoutubeDraftUrl(e.target.value)}
                        placeholder="วางลิงก์ YouTube เช่น https://www.youtube.com/watch?v=..."
                        style={{ flex: 1, padding: "7px 10px", borderRadius: 8, border: "1px solid #FCA5A5" }}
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
                        style={{
                          background: "#DC2626",
                          color: "#FFFFFF",
                          border: "none",
                          borderRadius: 8,
                          padding: "7px 14px",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        แทรกคลิป
                      </button>
                    </div>
                  )}

                  <textarea
                    ref={markdownRef}
                    rows={16}
                    value={form.content_markdown}
                    onPaste={handlePasteInEditor}
                    onChange={(e) => setForm((p) => ({ ...p, content_markdown: e.target.value }))}
                    placeholder="เขียนเนื้อหาบทความ Markdown ที่นี่... (รองรับ Ctrl+V วางภาพ)"
                    style={{
                      width: "100%",
                      padding: 12,
                      borderRadius: 10,
                      border: "1.5px solid #CBD5E1",
                      fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                      fontSize: "0.84rem",
                      lineHeight: 1.6,
                    }}
                  />

                  {/* Route CTA & FAQs / References compact settings */}
                  <div className="ta-admin-2col" style={{ gap: 10 }}>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.76rem", fontWeight: 700, minWidth: 0 }}>
                      <span>Default Scan CTA Origin</span>
                      <input
                        value={form.cta_origin}
                        onChange={(e) => setForm((p) => ({ ...p, cta_origin: e.target.value }))}
                        placeholder="BKK,DMK"
                        style={{ width: "100%", padding: "7px 9px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                      />
                    </label>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.76rem", fontWeight: 700, minWidth: 0 }}>
                      <span>Default Scan CTA Destination</span>
                      <input
                        value={form.cta_dest}
                        onChange={(e) => setForm((p) => ({ ...p, cta_dest: e.target.value }))}
                        placeholder="COUNTRY_JP หรือ METRO_TYO"
                        style={{ width: "100%", padding: "7px 9px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                      />
                    </label>
                  </div>

                  {/* FAQs editor (JSON-LD FAQPage) */}
                  <div style={{ borderTop: "1px solid #E2E8F0", paddingTop: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <strong style={{ fontSize: "0.8rem" }}>❓ คำถามที่พบบ่อย (FAQPage SEO)</strong>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            faqs_json: [...p.faqs_json, { question: "", answer: "" }],
                          }))
                        }
                        style={{ fontSize: "0.74rem", fontWeight: 700, padding: "4px 8px", borderRadius: 6, border: "1px solid #CBD5E1", background: "#F8FAFC", cursor: "pointer" }}
                      >
                        + เพิ่มคำถาม
                      </button>
                    </div>
                    {form.faqs_json.map((fq, fi) => (
                      <div key={fi} className="ta-admin-faq-row">
                        <input
                          value={fq.question}
                          onChange={(e) => {
                            const next = [...form.faqs_json];
                            next[fi] = { ...next[fi], question: e.target.value };
                            setForm((p) => ({ ...p, faqs_json: next }));
                          }}
                          placeholder="คำถาม..."
                          style={{ padding: "6px 8px", borderRadius: 6, border: "1px solid #CBD5E1", fontSize: "0.78rem" }}
                        />
                        <input
                          value={fq.answer}
                          onChange={(e) => {
                            const next = [...form.faqs_json];
                            next[fi] = { ...next[fi], answer: e.target.value };
                            setForm((p) => ({ ...p, faqs_json: next }));
                          }}
                          placeholder="คำตอบ..."
                          style={{ padding: "6px 8px", borderRadius: 6, border: "1px solid #CBD5E1", fontSize: "0.78rem" }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              faqs_json: p.faqs_json.filter((_, idx) => idx !== fi),
                            }))
                          }
                          style={{ border: "none", background: "#FEE2E2", color: "#B91C1C", borderRadius: 6, padding: "0 9px", cursor: "pointer", fontWeight: 700 }}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* References editor */}
                  <div style={{ borderTop: "1px solid #E2E8F0", paddingTop: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                      <strong style={{ fontSize: "0.8rem" }}>📚 แหล่งอ้างอิง (References สำหรับ E-E-A-T)</strong>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            references_json: [...p.references_json, { title: "", url: "" }],
                          }))
                        }
                        style={{ fontSize: "0.74rem", fontWeight: 700, padding: "4px 8px", borderRadius: 6, border: "1px solid #CBD5E1", background: "#F8FAFC", cursor: "pointer" }}
                      >
                        + เพิ่มอ้างอิง
                      </button>
                    </div>
                    {form.references_json.map((r, ri) => (
                      <div key={ri} className="ta-admin-ref-row">
                        <input
                          value={r.title}
                          onChange={(e) => {
                            const next = [...form.references_json];
                            next[ri] = { ...next[ri], title: e.target.value };
                            setForm((p) => ({ ...p, references_json: next }));
                          }}
                          placeholder="ชื่อแหล่งอ้างอิง"
                          style={{ padding: "6px 8px", borderRadius: 6, border: "1px solid #CBD5E1", fontSize: "0.78rem" }}
                        />
                        <input
                          value={r.url}
                          onChange={(e) => {
                            const next = [...form.references_json];
                            next[ri] = { ...next[ri], url: e.target.value };
                            setForm((p) => ({ ...p, references_json: next }));
                          }}
                          placeholder="https://..."
                          style={{ padding: "6px 8px", borderRadius: 6, border: "1px solid #CBD5E1", fontSize: "0.78rem" }}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              references_json: p.references_json.filter((_, idx) => idx !== ri),
                            }))
                          }
                          style={{ border: "none", background: "#FEE2E2", color: "#B91C1C", borderRadius: 6, padding: "0 9px", cursor: "pointer", fontWeight: 700 }}
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Admin Notes */}
                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.76rem", fontWeight: 700 }}>
                    <span>บันทึกสำหรับ Admin / AI Queue Notes</span>
                    <input
                      value={form.admin_notes}
                      onChange={(e) => setForm((p) => ({ ...p, admin_notes: e.target.value }))}
                      placeholder="หมายเหตุการตรวจทาน..."
                      style={{ padding: "7px 9px", borderRadius: 8, border: "1px solid #CBD5E1" }}
                    />
                  </label>
                </div>
              )}

              {/* LIVE PREVIEW PANE */}
              {viewMode !== "edit" && (
                <div
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid #E2E8F0",
                    borderRadius: 16,
                    padding: 20,
                    minWidth: 0,
                    maxHeight: viewMode === "split" ? "82vh" : undefined,
                    overflowY: viewMode === "split" ? "auto" : undefined,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, paddingBottom: 8, borderBottom: "1px solid #E2E8F0" }}>
                    <span style={{ fontSize: "0.78rem", fontWeight: 800, color: "#0284C7", display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <BrandIcon name="info" size={14} color="#0284C7" accent="#38BDF8" />
                      <span>LIVE PREVIEW (หน้าเว็บจริงก่อน Approve)</span>
                    </span>
                    <span style={{ ...statusBadgeStyle(form.status), fontSize: "0.72rem", fontWeight: 800, padding: "2px 9px", borderRadius: 999 }}>
                      {statusLabel(form.status)}
                    </span>
                  </div>

                  <h1 style={{ margin: "0 0 12px", fontSize: "1.45rem", fontWeight: 800, color: "#0A192F", lineHeight: 1.35 }}>
                    {form.h1 || "(ตัวอย่างหัวข้อ H1)"}
                  </h1>

                  {form.cover_image_url && (
                    <figure style={{ margin: "0 0 16px", borderRadius: 12, overflow: "hidden", border: form.cover_image_alt.trim() ? "1px solid #E2E8F0" : "2px solid #EF4444", background: "#0A192F" }}>
                      <img
                        src={form.cover_image_url}
                        alt={form.cover_image_alt || "missing alt"}
                        style={{ width: "100%", height: "auto", maxHeight: 380, objectFit: "contain", display: "block", background: "#0A192F" }}
                      />
                      {!form.cover_image_alt.trim() && (
                        <figcaption style={{ padding: 8, background: "#FEF2F2", color: "#B91C1C", fontSize: "0.76rem", fontWeight: 700 }}>
                          ⚠️ รูปภาพปกยังขาด Alt Text
                        </figcaption>
                      )}
                    </figure>
                  )}

                  <BlogArticleRenderer markdown={form.content_markdown} showAdminWarnings />
                </div>
              )}
            </div>
          </section>
        </div>
        )}
      </main>
    </div>
  );
}
