import type { BlogPost, BlogSeoAudit } from "@/lib/blog-types";

export interface LineNotifyResult {
  sent: boolean;
  mode: "line_api" | "skipped_unconfigured" | "error";
  recipients: number;
  statusCode?: number;
  error?: string;
  flexPreview: Record<string, unknown>;
}

export function isLineMessagingConfigured(): boolean {
  const token = (process.env.LINE_CHANNEL_ACCESS_TOKEN || "").trim();
  const userIds = (process.env.LINE_ADMIN_USER_ID || "").trim();
  return Boolean(token && userIds);
}

export function getLineAdminTargets(): string[] {
  return (process.env.LINE_ADMIN_USER_ID || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

export function buildLineReviewFlexPayload(
  post: BlogPost,
  audit: BlogSeoAudit,
  siteUrlBase?: string
): Record<string, unknown> {
  const siteUrl = (siteUrlBase || process.env.NEXT_PUBLIC_SITE_URL || "https://faretarget.com")
    .trim()
    .replace(/\/+$/, "");
  const reviewUrl = `${siteUrl}/admin/blog?postId=${encodeURIComponent(post.id)}`;
  const publicCoverHttps =
    post.cover_image_url && post.cover_image_url.startsWith("https://")
      ? post.cover_image_url
      : null;

  const seoSummary = audit.canPublish
    ? `พร้อม Approve (${audit.h2Count} H2 • ${audit.warnings.length} คำแนะนำ)`
    : `ต้องแก้ ${audit.errors.length} จุดก่อน Publish`;

  const bubble: Record<string, unknown> = {
    type: "bubble",
    size: "mega",
    header: {
      type: "box",
      layout: "vertical",
      backgroundColor: "#0A192F",
      paddingAll: "14px",
      contents: [
        {
          type: "text",
          text: "FARETARGET • AI DRAFT REVIEW",
          color: "#36CE66",
          size: "xs",
          weight: "bold",
        },
        {
          type: "text",
          text: "มีบทความใหม่รอ Admin ตรวจสอบ",
          color: "#FFFFFF",
          size: "md",
          weight: "bold",
          margin: "xs",
        },
      ],
    },
    body: {
      type: "box",
      layout: "vertical",
      spacing: "sm",
      contents: [
        {
          type: "text",
          text: post.h1,
          weight: "bold",
          size: "md",
          wrap: true,
          maxLines: 3,
          color: "#0F172A",
        },
        {
          type: "separator",
          margin: "sm",
        },
        {
          type: "box",
          layout: "vertical",
          spacing: "xs",
          margin: "sm",
          contents: [
            {
              type: "text",
              text: `Slug: /blog/${post.slug}`,
              size: "xs",
              color: "#475569",
              wrap: true,
            },
            {
              type: "text",
              text: `เส้นทาง CTA: ${post.cta_origin || "BKK,DMK"} ➔ ${post.cta_dest || "-"}`,
              size: "xs",
              color: "#475569",
              wrap: true,
            },
            {
              type: "text",
              text: `SEO Check: ${seoSummary}`,
              size: "xs",
              weight: "bold",
              color: audit.canPublish ? "#047857" : "#B45309",
              wrap: true,
            },
            {
              type: "text",
              text: `AI Engine: ${post.ai_provider || "gemini"}`,
              size: "xs",
              color: "#64748B",
            },
          ],
        },
      ],
    },
    footer: {
      type: "box",
      layout: "vertical",
      spacing: "sm",
      contents: [
        {
          type: "button",
          style: "primary",
          color: "#36CE66",
          action: {
            type: "uri",
            label: "เปิดตรวจ & Approve บน Admin",
            uri: reviewUrl,
          },
        },
      ],
    },
  };

  if (publicCoverHttps) {
    bubble.hero = {
      type: "image",
      url: publicCoverHttps,
      size: "full",
      aspectRatio: "16:9",
      aspectMode: "cover",
    };
  }

  return {
    type: "flex",
    altText: `[FareTarget] บทความใหม่รออนุมัติ: ${post.h1.slice(0, 60)}`,
    contents: bubble,
  };
}

export async function sendLineReviewNotification(
  post: BlogPost,
  audit: BlogSeoAudit,
  options?: { siteUrlBase?: string }
): Promise<LineNotifyResult> {
  const token = (process.env.LINE_CHANNEL_ACCESS_TOKEN || "").trim();
  const targets = getLineAdminTargets();
  const flexMessage = buildLineReviewFlexPayload(post, audit, options?.siteUrlBase);

  if (!token || targets.length === 0) {
    return {
      sent: false,
      mode: "skipped_unconfigured",
      recipients: 0,
      flexPreview: flexMessage,
    };
  }

  let lastStatus = 200;
  const errors: string[] = [];
  let sentCount = 0;

  for (const targetId of targets) {
    try {
      const resp = await fetch("https://api.line.me/v2/bot/message/push", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          to: targetId,
          messages: [flexMessage],
          notificationDisabled: false,
        }),
        signal: AbortSignal.timeout(8000),
      });
      lastStatus = resp.status;
      if (resp.ok) {
        sentCount += 1;
      } else {
        const errBody = await resp.text();
        errors.push(`${targetId}: HTTP ${resp.status} ${errBody.slice(0, 120)}`);
      }
    } catch (err) {
      errors.push(`${targetId}: ${err instanceof Error ? err.message : "Network error"}`);
    }
  }

  return {
    sent: sentCount > 0,
    mode: sentCount > 0 ? "line_api" : "error",
    recipients: sentCount,
    statusCode: lastStatus,
    error: errors.length > 0 ? errors.join(" | ") : undefined,
    flexPreview: flexMessage,
  };
}
