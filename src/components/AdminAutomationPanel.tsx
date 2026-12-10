"use client";

import React, { useCallback, useEffect, useState } from "react";
import type {
  BlogPost,
  BlogTopicQueueItem,
  InfographicSpec,
  TopicQueueStatus,
} from "@/lib/blog-types";
import {
  renderBlogCoverToPngBlob,
  renderInfographicSpecToPngBlob,
} from "@/lib/infographic-canvas";
import {
  buildCleanSeoImageSlug,
  localizePlaceLabel,
  sanitizeVisualCopy,
} from "@/lib/blog-visual-labels";
import { SEO_ROUTE_GUIDES } from "@/lib/seo-routes";
import { AdminIcon } from "@/components/AdminEditorialIcons";

interface SystemReadiness {
  geminiConfigured: boolean;
  lineConfigured: boolean;
  travelpayoutsConfigured: boolean;
  supabaseConfigured: boolean;
}

interface AutomationRunApiResponse {
  post?: BlogPost;
  infographicSpec?: InfographicSpec | null;
  aiProviderMode?: "gemini" | "local_synthesizer";
  modelUsed?: string;
  mediaAnalyzedUrls?: string[];
  extracts?: Array<{
    url: string;
    sourceKind?: string;
    title: string;
    authorName?: string;
    fetched: boolean;
    error?: string;
  }>;
  benchmarks?: {
    provider: "travelpayouts" | "demo";
    lowestPriceThb: number | null;
    offerCount: number;
  };
  imageResult?: { generated: boolean; url?: string; error?: string };
  lineNotification?: {
    sent: boolean;
    mode: string;
    recipients: number;
    error?: string;
    flexPreview?: Record<string, unknown>;
  } | null;
  error?: string;
}

function queueBadgeStyle(status: TopicQueueStatus): React.CSSProperties {
  if (status === "completed") {
    return { background: "#ECFDF5", color: "#047857", border: "1px solid #A7F3D0" };
  }
  if (status === "running") {
    return { background: "#EFF6FF", color: "#1D4ED8", border: "1px solid #BFDBFE" };
  }
  if (status === "failed") {
    return { background: "#FEF2F2", color: "#B91C1C", border: "1px solid #FECACA" };
  }
  return { background: "#FEF3C7", color: "#92400E", border: "1px solid #FDE68A" };
}

export async function upgradePostInfographicToPng(
  post: BlogPost,
  spec: InfographicSpec,
  options?: { brandCover?: boolean }
): Promise<{ post: BlogPost; pngUrl: string }> {
  const postLang = post.lang === "en" ? "en" : post.lang === "de" ? "de" : "th";
  const cleanPrefix = buildCleanSeoImageSlug(post.cta_origin, post.cta_dest, post.slug);
  const blob = await renderInfographicSpecToPngBlob(spec, postLang);
  const file = new File([blob], `${cleanPrefix}-radar.png`, {
    type: "image/png",
  });
  const fd = new FormData();
  fd.append("file", file);
  fd.append("slug", `${cleanPrefix}-radar`);
  fd.append(
    "alt",
    sanitizeVisualCopy(spec.altText || post.cover_image_alt || post.h1, postLang)
  );

  const uploadResp = await fetch("/api/admin/media", { method: "POST", body: fd });
  const uploadJson = (await uploadResp.json()) as { url?: string; error?: string };
  if (!uploadResp.ok || !uploadJson.url) {
    throw new Error(uploadJson.error || "Failed uploading rendered PNG infographic");
  }

  const svgUrl = `/api/infographic/${post.id}.svg`;
  const nextMarkdown = post.content_markdown.includes(svgUrl)
    ? post.content_markdown.split(svgUrl).join(uploadJson.url)
    : post.content_markdown.includes(uploadJson.url)
      ? post.content_markdown
      : `${post.content_markdown}\n\n![${sanitizeVisualCopy(spec.altText || post.h1, postLang)}](${uploadJson.url})\n`;

  const coverSvgUrl = `/api/blog-cover/${post.id}.svg`;
  let nextCover = post.cover_image_url;
  const shouldRenderBrandedCover =
    !nextCover ||
    nextCover === svgUrl ||
    nextCover === coverSvgUrl ||
    Boolean(options?.brandCover);

  if (shouldRenderBrandedCover) {
    try {
      const firstPrice =
        spec.bars && spec.bars.length > 0 ? Number(spec.bars[0].priceThb || 0) : null;
      const bgCandidate =
        nextCover &&
        nextCover !== svgUrl &&
        !nextCover.startsWith("/api/blog-cover/")
          ? nextCover
          : null;
      const coverBlob = await renderBlogCoverToPngBlob({
        h1: post.h1,
        category: post.category,
        lang: postLang,
        ctaOrigin: post.cta_origin,
        ctaDest: post.cta_dest,
        priceHintThb: firstPrice && firstPrice > 0 ? firstPrice : null,
        backgroundImageUrl: bgCandidate,
      });
      const coverFile = new File([coverBlob], `${cleanPrefix}-cover.png`, {
        type: "image/png",
      });
      const coverFd = new FormData();
      coverFd.append("file", coverFile);
      coverFd.append("slug", `${cleanPrefix}-cover`);
      const origHuman = localizePlaceLabel(post.cta_origin || "BKK,DMK", postLang);
      const destHuman = localizePlaceLabel(post.cta_dest || "", postLang);
      const cleanCoverAlt = sanitizeVisualCopy(
        post.cover_image_alt ||
          (postLang === "de"
            ? `FareTarget Routen-Guide und Flugpreisvergleich von ${origHuman} nach ${destHuman}`
            : postLang === "en"
              ? `FareTarget route guide and fare comparison from ${origHuman} to ${destHuman}`
              : `ภาพหน้าปกคู่มือเดินทางและเทียบราคาตั๋วเครื่องบิน ${origHuman} ไป ${destHuman} จาก FareTarget`),
        postLang
      );
      coverFd.append("alt", cleanCoverAlt);
      const coverUpload = await fetch("/api/admin/media", { method: "POST", body: coverFd });
      const coverJson = (await coverUpload.json()) as { url?: string };
      if (coverUpload.ok && coverJson.url) {
        nextCover = coverJson.url;
      }
    } catch {
      if (!nextCover || nextCover === svgUrl) {
        nextCover = coverSvgUrl;
      }
    }
  }

  const patchResp = await fetch(`/api/admin/posts/${post.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      slug: post.slug,
      status: post.status,
      lang: post.lang,
      h1: post.h1,
      meta_title: post.meta_title,
      meta_description: post.meta_description,
      excerpt: post.excerpt,
      cover_image_url: nextCover,
      cover_image_alt: sanitizeVisualCopy(
        post.cover_image_alt || spec.altText,
        postLang
      ),
      category: post.category,
      tags: post.tags,
      content_markdown: nextMarkdown,
      faqs_json: post.faqs_json,
      references_json: post.references_json,
      infographic_json: spec,
      cta_origin: post.cta_origin,
      cta_dest: post.cta_dest,
      cta_label: post.cta_label,
      ai_generated: post.ai_generated,
      ai_provider: post.ai_provider,
      admin_notes: post.admin_notes,
      author_name: post.author_name,
    }),
  });
  const patchJson = (await patchResp.json()) as { post?: BlogPost; error?: string };
  if (!patchResp.ok || !patchJson.post) {
    throw new Error(patchJson.error || "Failed attaching PNG infographic URL to post");
  }
  return { post: patchJson.post, pngUrl: uploadJson.url };
}

export function AdminAutomationPanel({
  onPostGenerated,
  onOpenExistingPost,
  onQueuedCountChange,
}: {
  onPostGenerated: (post: BlogPost, message: string, lineFlex?: Record<string, unknown>) => void;
  onOpenExistingPost: (postId: string) => void;
  onQueuedCountChange?: (queuedCount: number) => void;
}) {
  const [queueItems, setQueueItems] = useState<BlogTopicQueueItem[]>([]);
  const [systemStatus, setSystemStatus] = useState<SystemReadiness>({
    geminiConfigured: false,
    lineConfigured: false,
    travelpayoutsConfigured: false,
    supabaseConfigured: false,
  });
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [runningPipeline, setRunningPipeline] = useState(false);
  const [statusLog, setStatusLog] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [lastFlexPreview, setLastFlexPreview] = useState<Record<string, unknown> | null>(null);

  // Form states
  const [topic, setTopic] = useState("");
  const [targetSlug, setTargetSlug] = useState("");
  const [topicLang, setTopicLang] = useState<"th" | "en" | "de">("th");
  const [category, setCategory] = useState("airport-compare");
  const [origin, setOrigin] = useState("BKK,DMK");
  const [dest, setDest] = useState("METRO_TYO");
  const [refsText, setRefsText] = useState(
    "https://www.narita-airport.jp/en/access/\nhttps://tokyo-haneda.com/en/access/train/index.html"
  );
  const [extraInstructions, setExtraInstructions] = useState("");
  const [pastedSourceText, setPastedSourceText] = useState("");
  const [includeLiveFares, setIncludeLiveFares] = useState(true);
  const [generateInfographic, setGenerateInfographic] = useState(true);
  const [generateAiCover, setGenerateAiCover] = useState(true);
  const [sendLineNotify, setSendLineNotify] = useState(true);

  const loadQueue = useCallback(async () => {
    setLoadingQueue(true);
    try {
      const resp = await fetch("/api/admin/automation/queue?status=all", { cache: "no-store" });
      if (!resp.ok) return;
      const json = (await resp.json()) as {
        items?: BlogTopicQueueItem[];
        status?: SystemReadiness;
      };
      const items = json.items || [];
      setQueueItems(items);
      if (json.status) setSystemStatus(json.status);
      onQueuedCountChange?.(items.filter((i) => i.status === "queued").length);
    } finally {
      setLoadingQueue(false);
    }
  }, [onQueuedCountChange]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const parseRefUrls = () =>
    refsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

  const handleApplyRoutePreset = (slug: string) => {
    const found = SEO_ROUTE_GUIDES.find((g) => g.slug === slug);
    if (!found) return;
    setOrigin(found.origin);
    setDest(found.destCode);
    if (found.localePriority === "de" || topicLang === "de") {
      setTopicLang("de");
      setTopic(`Flug-Guide & Preisvergleich: ${found.titleDe || found.titleEn} (±3 Tage Scan)`);
    } else if (topicLang === "en") {
      setTopic(`${found.titleEn}: Fare Comparison & ±3 Days Scan Guide`);
    } else {
      setTopic(`คู่มือจอง${found.titleTh} อัปเดตราคาและเทคนิคสแกน ±3 วัน`);
    }
    setTargetSlug(`${found.slug}-ai-guide`);
    setCategory("guides");
  };

  const executePipeline = async (payload: Record<string, unknown>, label: string) => {
    setErrorMsg("");
    setRunningPipeline(true);
    setLastFlexPreview(null);
    setStatusLog([
      `เริ่ม Pipeline: ${label}`,
      "1/4 กำลังดึงข้อมูลจาก Reference URLs และสแกนราคาจริงจาก FareTarget/Travelpayouts...",
    ]);

    try {
      const resp = await fetch("/api/admin/automation/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await resp.json()) as AutomationRunApiResponse;
      if (!resp.ok || !json.post) {
        setErrorMsg(json.error || "รัน AI Pipeline ไม่สำเร็จ");
        setStatusLog((prev) => [...prev, `ข้อผิดพลาด: ${json.error || "Unknown error"}`]);
        await loadQueue();
        return;
      }

      let finalPost = json.post;
      const refDetailLogs = (json.extracts || []).map((ex) => {
        const kindTag =
          ex.sourceKind === "youtube_video"
            ? "[YouTube]"
            : ex.sourceKind === "tiktok_post"
              ? "[TikTok]"
              : ex.sourceKind === "facebook_post" || ex.sourceKind === "instagram_post"
                ? "[Social]"
                : "[Web]";
        return ex.fetched
          ? `   - ${kindTag} ${ex.title}${ex.authorName ? ` (${ex.authorName})` : ""}`
          : `   - ${kindTag} (ไม่สำเร็จ): ${ex.error || ex.url}`;
      });
      const logs = [
        `1/4 วิจัยอ้างอิง ${json.extracts?.filter((e) => e.fetched).length || 0}/${json.extracts?.length || 0} ลิงก์ + ราคาอ้างอิง (${json.benchmarks?.provider || "demo"}) สำเร็จ`,
        ...refDetailLogs,
        `2/4 เขียนบทความ SEO JSON ด้วย ${json.aiProviderMode === "gemini" ? `Gemini (${json.modelUsed}${json.mediaAnalyzedUrls?.length ? ` + วิเคราะห์คลิป ${json.mediaAnalyzedUrls.length} คลิป` : ""})` : "Local Smart Synthesizer"} สำเร็จ`,
      ];

      if (json.imageResult?.generated && json.imageResult.url) {
        logs.push(`3/4 สร้างภาพปก AI (${json.imageResult.url}) สำเร็จ`);
      } else {
        logs.push("3/4 ข้ามภาพปก Gemini Image (ใช้ Thai Infographic เป็นภาพประกอบแทน)");
      }

      if (json.infographicSpec) {
        try {
          const upgraded = await upgradePostInfographicToPng(finalPost, json.infographicSpec, {
            brandCover: true,
          });
          finalPost = upgraded.post;
          logs.push(`3.5/4 แปลง Price Radar & Cover Brand PNG (${upgraded.pngUrl}) เรียบร้อย!`);
        } catch (pngErr) {
          logs.push(
            `3.5/4 ใช้ Infographic SVG ชั่วคราว (PNG convert note: ${pngErr instanceof Error ? pngErr.message : "skipped"})`
          );
        }
      }

      if (json.lineNotification) {
        if (json.lineNotification.flexPreview) {
          setLastFlexPreview(json.lineNotification.flexPreview);
        }
        logs.push(
          json.lineNotification.sent
            ? `4/4 ส่งแจ้งเตือนเข้า LINE OA (${json.lineNotification.recipients} ปลายทาง) เรียบร้อย!`
            : `4/4 LINE OA ยังไม่ได้ตั้งค่า Token — บทความถูกส่งเข้าคิว pending_review ใน Admin แล้ว`
        );
      }

      setStatusLog(logs);
      await loadQueue();

      onPostGenerated(
        finalPost,
        `สร้างบทความ "${finalPost.h1}" (${json.aiProviderMode === "gemini" ? "Gemini AI" : "Local Synthesizer"}) ส่งเข้าคิวรอ Admin ตรวจแล้ว`,
        json.lineNotification?.flexPreview
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Pipeline failed");
    } finally {
      setRunningPipeline(false);
    }
  };

  const handleAddToQueue = async () => {
    if (!topic.trim()) {
      setErrorMsg("กรุณากรอกหัวข้อบทความก่อนเพิ่มเข้าคิว");
      return;
    }
    setErrorMsg("");
    const resp = await fetch("/api/admin/automation/queue", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topic: topic.trim(),
        target_slug: targetSlug.trim(),
        lang: topicLang,
        category,
        origin,
        dest,
        reference_urls: parseRefUrls(),
        extra_instructions: extraInstructions.trim(),
        generate_infographic: generateInfographic,
        generate_ai_cover: generateAiCover,
      }),
    });
    const json = (await resp.json()) as { item?: BlogTopicQueueItem; error?: string };
    if (!resp.ok || !json.item) {
      setErrorMsg(json.error || "เพิ่มหัวข้อเข้าคิวไม่สำเร็จ");
      return;
    }
    setTopic("");
    setTargetSlug("");
    setExtraInstructions("");
    await loadQueue();
  };

  const handleDeleteQueue = async (id: string) => {
    await fetch(`/api/admin/automation/queue?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await loadQueue();
  };

  const handleResetFailedQueue = async () => {
    const failedItems = queueItems.filter((i) => i.status === "failed");
    if (failedItems.length === 0) return;
    setErrorMsg("");
    await Promise.all(
      failedItems.map((item) =>
        fetch("/api/admin/automation/queue", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: item.id,
            status: "queued",
            error_message: "",
          }),
        })
      )
    );
    await loadQueue();
  };

  const queuedCount = queueItems.filter((i) => i.status === "queued").length;
  const failedCount = queueItems.filter((i) => i.status === "failed").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Readiness Indicators Bar */}
      <div
        style={{
          background: "#FFFFFF",
          border: "1px solid #E5E7EB",
          borderRadius: 12,
          padding: "14px 18px",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          <strong className="ta-ed-inline" style={{ fontSize: "0.96rem", color: "#0A192F" }}>
            <AdminIcon name="bot" size={18} />
            <span>AI Content Automation Pipeline (Gemini, Thai PNG Infographic, LINE OA)</span>
          </strong>
          <span style={{ fontSize: "0.78rem", color: "#475569" }}>
            AI จะวิจัยจาก Reference URLs + ราคาจริงใน FareTarget แล้วส่งดราฟต์เข้าคิว{" "}
            <code>pending_review</code> ให้ Admin ตรวจและกด Publish เท่านั้น
          </span>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontSize: "0.74rem", fontWeight: 700 }}>
          <span
            className="ta-ed-inline"
            style={{
              padding: "4px 10px",
              borderRadius: 999,
              background: systemStatus.geminiConfigured ? "#ECFDF5" : "#FEF3C7",
              color: systemStatus.geminiConfigured ? "#047857" : "#92400E",
              border: systemStatus.geminiConfigured ? "1px solid #A7F3D0" : "1px solid #FDE68A",
            }}
          >
            <AdminIcon name={systemStatus.geminiConfigured ? "check" : "alert_triangle"} size={13} />
            <span>
              {systemStatus.geminiConfigured
                ? "Gemini AI: พร้อมใช้งาน"
                : "Gemini Key ว่าง (ใช้โหมดจำลองจากข้อมูลจริง)"}
            </span>
          </span>
          <span
            className="ta-ed-inline"
            style={{
              padding: "4px 10px",
              borderRadius: 999,
              background: systemStatus.lineConfigured ? "#ECFDF5" : "#F8FAFC",
              color: systemStatus.lineConfigured ? "#047857" : "#475569",
              border: systemStatus.lineConfigured ? "1px solid #A7F3D0" : "1px solid #E5E7EB",
            }}
          >
            <AdminIcon name={systemStatus.lineConfigured ? "check" : "clock"} size={13} />
            <span>{systemStatus.lineConfigured ? "LINE OA Push: เชื่อมแล้ว" : "LINE OA: ยังไม่ตั้ง Token"}</span>
          </span>
          <span
            className="ta-ed-inline"
            style={{
              padding: "4px 10px",
              borderRadius: 999,
              background: systemStatus.travelpayoutsConfigured ? "#ECFDF5" : "#F8FAFC",
              color: systemStatus.travelpayoutsConfigured ? "#047857" : "#475569",
              border: "1px solid #E5E7EB",
            }}
          >
            <AdminIcon name={systemStatus.travelpayoutsConfigured ? "check" : "plane"} size={13} />
            <span>{systemStatus.travelpayoutsConfigured ? "Travelpayouts API: สด" : "Travelpayouts Demo"}</span>
          </span>
        </div>
      </div>

      {errorMsg && (
        <div
          className="ta-ed-inline"
          style={{
            background: "#FEF2F2",
            border: "1px solid #FECACA",
            color: "#B91C1C",
            borderRadius: 10,
            padding: "10px 14px",
            fontSize: "0.84rem",
            fontWeight: 700,
          }}
        >
          <AdminIcon name="alert_triangle" size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusLog.length > 0 && (
        <div
          style={{
            background: "#0F172A",
            color: "#E2E8F0",
            borderRadius: 14,
            padding: "12px 16px",
            fontSize: "0.8rem",
            lineHeight: 1.65,
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
          }}
        >
          {statusLog.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))",
          gap: 16,
          alignItems: "start",
        }}
      >
        {/* LEFT: RUN IMMEDIATELY / QUEUE FORM */}
        <div
          style={{
            background: "#FFFFFF",
            border: "1px solid #E5E7EB",
            borderRadius: 12,
            padding: 18,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
            <strong className="ta-ed-inline" style={{ fontSize: "0.94rem", color: "#0A192F" }}>
              <AdminIcon name="sparkles" size={16} />
              <span>สั่ง AI วิจัยและร่างบทความใหม่</span>
            </strong>
            <select
              defaultValue=""
              onChange={(e) => handleApplyRoutePreset(e.target.value)}
              style={{
                padding: "5px 9px",
                borderRadius: 8,
                border: "1px solid #E5E7EB",
                fontSize: "0.75rem",
                background: "#F8FAFC",
                color: "#0A192F",
              }}
            >
              <option value="" disabled>
                เติมเส้นทางฮิตอัตโนมัติ...
              </option>
              {SEO_ROUTE_GUIDES.map((g) => (
                <option key={g.slug} value={g.slug}>
                  {g.localePriority === "de" ? `[DE] ${g.titleDe || g.titleEn}` : g.titleTh}
                </option>
              ))}
            </select>
          </div>

          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700, minWidth: 0 }}>
            <span>หัวข้อบทความ / Keyword หลัก *</span>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="เช่น นาริตะ vs ฮาเนดะ หรือ ตั๋วโอซาก้าเดือนไหนถูกสุด"
              style={{ width: "100%", minWidth: 0, boxSizing: "border-box", padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1" }}
            />
          </label>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.76rem", fontWeight: 700, minWidth: 0 }}>
              <span>URL Slug ที่ต้องการ (ไม่บังคับ)</span>
              <input
                value={targetSlug}
                onChange={(e) => setTargetSlug(e.target.value)}
                placeholder="osaka-kix-flight-guide"
                style={{ width: "100%", minWidth: 0, boxSizing: "border-box", padding: "7px 9px", borderRadius: 8, border: "1px solid #CBD5E1" }}
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.76rem", fontWeight: 700, minWidth: 0 }}>
              <span>ภาษาบทความ (Locale)</span>
              <select
                value={topicLang}
                onChange={(e) =>
                  setTopicLang(
                    e.target.value === "en" ? "en" : e.target.value === "de" ? "de" : "th"
                  )
                }
                style={{ width: "100%", minWidth: 0, boxSizing: "border-box", padding: "7px 9px", borderRadius: 8, border: "1px solid #CBD5E1" }}
              >
                <option value="th">ไทย (/blog/...)</option>
                <option value="en">English (/en/blog/...)</option>
                <option value="de">Deutsch (/de/blog/...)</option>
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.76rem", fontWeight: 700, minWidth: 0 }}>
              <span>หมวดหมู่ SEO</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{ width: "100%", minWidth: 0, boxSizing: "border-box", padding: "7px 9px", borderRadius: 8, border: "1px solid #CBD5E1" }}
              >
                <option value="airport-compare">เทียบสนามบิน</option>
                <option value="deals-tips">ทริคจองตั๋วถูก</option>
                <option value="guides">คู่มือเดินทาง</option>
                <option value="news">ข่าว & โปร</option>
              </select>
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.76rem", fontWeight: 700, minWidth: 0 }}>
              <span>สนามบินต้นทาง (สำหรับสแกนราคา + ปุ่ม CTA)</span>
              <input
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder="BKK,DMK"
                style={{ width: "100%", minWidth: 0, boxSizing: "border-box", padding: "7px 9px", borderRadius: 8, border: "1px solid #CBD5E1" }}
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.76rem", fontWeight: 700, minWidth: 0 }}>
              <span>ปลายทาง (IATA / METRO_TYO / COUNTRY_JP)</span>
              <input
                value={dest}
                onChange={(e) => setDest(e.target.value)}
                placeholder="METRO_TYO"
                style={{ width: "100%", minWidth: 0, boxSizing: "border-box", padding: "7px 9px", borderRadius: 8, border: "1px solid #CBD5E1" }}
              />
            </label>
          </div>

          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.76rem", fontWeight: 700, minWidth: 0 }}>
            <span>Reference URLs สำหรับ AI อ่านและอ้างอิง (บรรทัดละ 1 ลิงก์)</span>
            <span style={{ fontSize: "0.7rem", fontWeight: 500, color: "#64748B" }}>
              รองรับเว็บข่าว/สนามบิน, Public YouTube (ให้ Gemini ดูคลิปสรุปได้) และ TikTok (ดึงแคปชั่น); ส่วน FB/IG ก๊อปข้อความวางด้านล่าง
            </span>
            <textarea
              rows={3}
              value={refsText}
              onChange={(e) => setRefsText(e.target.value)}
              placeholder="https://www.narita-airport.jp/en/access/ หรือ https://www.youtube.com/watch?v=..."
              style={{ width: "100%", minWidth: 0, boxSizing: "border-box", padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: "0.78rem" }}
            />
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.76rem", fontWeight: 700, minWidth: 0 }}>
            <span>ข้อความคัดลอกเพิ่มจาก Facebook / IG / TikTok (กรณีโพสต์ติดล็อกอิน — ไม่บังคับ)</span>
            <textarea
              rows={2}
              value={pastedSourceText}
              onChange={(e) => setPastedSourceText(e.target.value)}
              placeholder="วางข้อความแคปชั่น หรือข้อมูลสรุปที่คัดลอกจากโพสต์โซเชียล..."
              style={{ width: "100%", minWidth: 0, boxSizing: "border-box", padding: "8px 10px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: "0.78rem" }}
            />
          </label>

          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.76rem", fontWeight: 700, minWidth: 0 }}>
            <span>คำสั่งเพิ่มเติมให้ AI (เช่น เน้นกลุ่มคนทำงาน / เปรียบเทียบน้ำหนักกระเป๋า)</span>
            <input
              value={extraInstructions}
              onChange={(e) => setExtraInstructions(e.target.value)}
              placeholder="ไม่บังคับ..."
              style={{ width: "100%", minWidth: 0, boxSizing: "border-box", padding: "7px 9px", borderRadius: 8, border: "1px solid #CBD5E1" }}
            />
          </label>

          <div className="ta-admin-2col" style={{ fontSize: "0.78rem", background: "#F8FAFC", padding: 10, borderRadius: 10 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input type="checkbox" checked={includeLiveFares} onChange={(e) => setIncludeLiveFares(e.target.checked)} />
              <span>ดึงราคาจริง ±3 วัน</span>
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input type="checkbox" checked={generateInfographic} onChange={(e) => setGenerateInfographic(e.target.checked)} />
              <span>สร้าง Infographic PNG ไทย</span>
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input type="checkbox" checked={generateAiCover} onChange={(e) => setGenerateAiCover(e.target.checked)} />
              <span>ภาพปก Gemini Image</span>
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <input type="checkbox" checked={sendLineNotify} onChange={(e) => setSendLineNotify(e.target.checked)} />
              <span>แจ้งเตือนเข้า LINE OA</span>
            </label>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              disabled={runningPipeline || !topic.trim()}
              onClick={() =>
                void executePipeline(
                  {
                    topic: topic.trim(),
                    targetSlug: targetSlug.trim(),
                    lang: topicLang,
                    category,
                    origin,
                    dest,
                    referenceUrls: parseRefUrls(),
                    extraInstructions: extraInstructions.trim(),
                    pastedSourceText: pastedSourceText.trim(),
                    includeLiveFares,
                    generateInfographic,
                    generateAiCover,
                    sendLineNotify,
                  },
                  topic.trim()
                )
              }
              className="ta-ed-btn ta-ed-btn-primary"
              style={{
                flex: 1,
                height: 38,
                opacity: runningPipeline || !topic.trim() ? 0.55 : 1,
              }}
            >
              <AdminIcon name="sparkles" size={15} />
              <span>{runningPipeline ? "กำลังรัน AI Pipeline..." : "สั่ง AI วิจัย & ร่างบทความทันที"}</span>
            </button>

            <button
              type="button"
              disabled={runningPipeline || !topic.trim()}
              onClick={() => void handleAddToQueue()}
              className="ta-ed-btn ta-ed-btn-outline"
              style={{ height: 38 }}
            >
              <AdminIcon name="plus" size={14} />
              <span>เก็บเข้าคิวรันภายหลัง</span>
            </button>
          </div>

          {lastFlexPreview && (
            <details style={{ fontSize: "0.75rem", background: "#F8FAFC", border: "1px solid #E5E7EB", borderRadius: 10, padding: 10 }}>
              <summary className="ta-ed-inline" style={{ cursor: "pointer", fontWeight: 700, color: "#047857" }}>
                <AdminIcon name="message_square" size={14} />
                <span>ดูตัวอย่าง LINE OA Flex Message Payload ที่สร้าง</span>
              </summary>
              <pre style={{ margin: "8px 0 0", whiteSpace: "pre-wrap", wordBreak: "break-word", fontSize: "0.7rem", color: "#334155" }}>
                {JSON.stringify(lastFlexPreview, null, 2)}
              </pre>
            </details>
          )}
        </div>

        {/* RIGHT: SCHEDULED TOPIC QUEUE + CRON/n8n SETUP */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div
            style={{
              background: "#FFFFFF",
              border: "1px solid #E5E7EB",
              borderRadius: 12,
              padding: 18,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <strong className="ta-ed-inline" style={{ fontSize: "0.94rem", color: "#0A192F" }}>
                <AdminIcon name="list" size={16} />
                <span>
                  คิวหัวข้อรอผลิตอัตโนมัติ ({queuedCount} คิวรอ{failedCount > 0 ? ` • ${failedCount} ล้มเหลว` : ""})
                </span>
              </strong>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                {failedCount > 0 && (
                  <button
                    type="button"
                    disabled={runningPipeline}
                    onClick={() => void handleResetFailedQueue()}
                    className="ta-ed-btn"
                    style={{
                      background: "#FEF2F2",
                      color: "#B91C1C",
                      border: "1px solid #FECACA",
                    }}
                  >
                    <span>รีเซ็ตคิวที่ Failed ({failedCount})</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={runningPipeline || queuedCount === 0}
                  onClick={() => void executePipeline({ useNextQueued: true }, "Next Queued Topic")}
                  className="ta-ed-btn ta-ed-btn-navy"
                >
                  <AdminIcon name="zap" size={14} />
                  <span>รันคิวถัดไป</span>
                </button>
              </div>
            </div>

            {loadingQueue ? (
              <div style={{ fontSize: "0.82rem", color: "#64748B" }}>กำลังโหลดคิวหัวข้อ...</div>
            ) : queueItems.length === 0 ? (
              <div style={{ fontSize: "0.82rem", color: "#64748B" }}>ยังไม่มีหัวข้อในคิว</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: "55vh", overflowY: "auto" }}>
                {queueItems.map((q) => (
                  <div
                    key={q.id}
                    style={{
                      border: "1px solid #E2E8F0",
                      borderRadius: 12,
                      padding: 12,
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                      background: q.status === "queued" ? "#FFFFFF" : "#F8FAFC",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <span
                        style={{
                          ...queueBadgeStyle(q.status),
                          fontSize: "0.7rem",
                          fontWeight: 800,
                          padding: "2px 8px",
                          borderRadius: 999,
                        }}
                      >
                        {q.status.toUpperCase()} • {(q.lang || "th").toUpperCase()} • P{q.priority}
                      </span>
                      <span className="ta-ed-inline" style={{ fontSize: "0.72rem", color: "#64748B", fontWeight: 700 }}>
                        <span>{q.origin}</span>
                        <AdminIcon name="arrow_right" size={12} />
                        <span>{q.dest || "-"} ({q.reference_urls.length} refs)</span>
                      </span>
                    </div>

                    <div style={{ fontSize: "0.85rem", fontWeight: 700, color: "#0A192F", lineHeight: 1.4 }}>
                      {q.topic}
                    </div>

                    {q.error_message && (
                      <div style={{ fontSize: "0.74rem", color: "#B91C1C" }}>
                        Error: {q.error_message}
                      </div>
                    )}

                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 2 }}>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          type="button"
                          disabled={runningPipeline}
                          onClick={() => void executePipeline({ queueId: q.id }, q.topic)}
                          className="ta-ed-inline"
                          style={{
                            background: "#EFF6FF",
                            color: "#1D4ED8",
                            border: "1px solid #BFDBFE",
                            borderRadius: 7,
                            padding: "4px 10px",
                            fontSize: "0.75rem",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          <AdminIcon name="youtube" size={12} />
                          <span>รันหัวข้อนี้</span>
                        </button>
                        {q.generated_post_id && (
                          <button
                            type="button"
                            onClick={() => onOpenExistingPost(q.generated_post_id!)}
                            className="ta-ed-inline"
                            style={{
                              background: "#ECFDF5",
                              color: "#047857",
                              border: "1px solid #A7F3D0",
                              borderRadius: 7,
                              padding: "4px 10px",
                              fontSize: "0.75rem",
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            <span>เปิดตรวจบทความ</span>
                            <AdminIcon name="arrow_right" size={12} />
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleDeleteQueue(q.id)}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "#DC2626",
                          fontSize: "0.74rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        ลบ
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Cron / CLI / n8n Guide */}
          <div
            style={{
              background: "#FFFFFF",
              border: "1px solid #E5E7EB",
              borderRadius: 12,
              padding: 16,
              display: "flex",
              flexDirection: "column",
              gap: 8,
              fontSize: "0.78rem",
              color: "#334155",
            }}
          >
            <strong className="ta-ed-inline" style={{ color: "#0A192F", fontSize: "0.86rem" }}>
              <AdminIcon name="clock" size={15} />
              <span>ตั้งเวลาอัตโนมัติ (CLI / Cron / n8n Webhook)</span>
            </strong>
            <div>
              • <strong>คำสั่งรันจาก Terminal / Task Scheduler:</strong>
              <div style={{ marginTop: 4, background: "#0F172A", color: "#86EFAC", padding: "7px 10px", borderRadius: 8, fontFamily: "monospace", fontSize: "0.74rem" }}>
                node scripts/run-blog-automation.mjs --next-queue
              </div>
            </div>
            <div>
              • <strong>API Trigger สำหรับ Cron / n8n:</strong>{" "}
              <code>POST /api/admin/automation/run</code> (แนบ <code>x-admin-secret</code> หรือ{" "}
              <code>Authorization: Bearer $CRON_SECRET</code>)
            </div>
            <div>
              • <strong>n8n Workflow Template:</strong> นำเข้าไฟล์{" "}
              <code>automation/n8n-faretarget-blog-workflow.json</code> เข้า n8n ได้ทันที
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
