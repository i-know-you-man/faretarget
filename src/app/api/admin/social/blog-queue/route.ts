import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  buildBlogFirstCommentText,
  deleteSocialQueueItem,
  generateBlogFacebookDraftCopy,
  isFacebookGraphConfigured,
  listSocialQueueItems,
  normalizePublicFacebookImageUrl,
  publishToFacebookPageWithFirstComment,
  saveSocialQueueItemDetailed,
  type SocialPostQueueItem,
} from "@/lib/facebook-social";
import {
  computeNextConflictFreeFacebookSlot,
  formatBangkokSlotLabel,
} from "@/lib/social-scheduler";

export const dynamic = "force-dynamic";

function resolveBangkokDateTimeToIso(input: string): string | null {
  const trimmed = String(input || "").trim();
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const sec = match[3] || "00";
  const dt = new Date(`${match[1]}T${match[2]}:${sec}+07:00`);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString();
}

function pickPriorityQueueItem(
  existing: SocialPostQueueItem | undefined,
  candidate: SocialPostQueueItem
): SocialPostQueueItem {
  if (!existing) return candidate;
  const rank = (s: SocialPostQueueItem["status"]): number => {
    if (s === "published") return 5;
    if (s === "approved") return 4;
    if (s === "pending_review") return 3;
    if (s === "failed") return 2;
    return 1;
  };
  const rDiff = rank(candidate.status) - rank(existing.status);
  if (rDiff > 0) return candidate;
  if (rDiff < 0) return existing;
  return candidate.updated_at >= existing.updated_at ? candidate : existing;
}

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  try {
    const [items, suggestedSlot] = await Promise.all([
      listSocialQueueItems(120),
      computeNextConflictFreeFacebookSlot(),
    ]);

    const statusByBlogPostId: Record<string, SocialPostQueueItem> = {};
    for (const item of items) {
      if (!item.blog_post_id) continue;
      statusByBlogPostId[item.blog_post_id] = pickPriorityQueueItem(
        statusByBlogPostId[item.blog_post_id],
        item
      );
    }

    const scheduledItems = items
      .filter(
        (item) =>
          item.post_type === "blog_article" ||
          Boolean(item.blog_post_id) ||
          Boolean(item.scheduled_for)
      )
      .sort((a, b) => {
        const aTime = a.scheduled_for || a.dep_date || a.created_at;
        const bTime = b.scheduled_for || b.dep_date || b.created_at;
        return aTime.localeCompare(bTime);
      });

    return NextResponse.json({
      items,
      scheduledItems,
      statusByBlogPostId,
      suggestedSlot,
      fbGraphConfigured: isFacebookGraphConfigured(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load blog Facebook queue" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      action?: "generate_caption" | "queue" | "update" | "post_now";
      queueId?: string;
      blogPostId?: string;
      slug?: string;
      title?: string;
      h1?: string;
      metaDescription?: string;
      excerpt?: string;
      contentMarkdown?: string;
      lang?: "th" | "en" | "de";
      imageUrl?: string;
      captionText?: string;
      firstCommentText?: string;
      scheduleMode?: "auto" | "manual";
      manualDateTime?: string;
      scheduledForIso?: string;
      confirmDuplicate?: boolean;
    };

    const action = body.action || "queue";

    if (action === "generate_caption") {
      const slug = String(body.slug || "").trim();
      const h1 = String(body.h1 || body.title || "").trim();
      if (!slug || !h1) {
        return NextResponse.json(
          { error: "ต้องระบุหัวข้อ (H1) และ Slug ของบทความก่อนสร้างแคปชัน" },
          { status: 400 }
        );
      }

      const [draft, suggestedSlot] = await Promise.all([
        generateBlogFacebookDraftCopy({
          h1,
          meta_description: body.metaDescription,
          excerpt: body.excerpt,
          content_markdown: body.contentMarkdown,
          slug,
          lang: body.lang === "en" ? "en" : body.lang === "de" ? "de" : "th",
        }),
        computeNextConflictFreeFacebookSlot({ excludeQueueId: body.queueId }),
      ]);

      return NextResponse.json({
        ok: true,
        captionText: draft.caption_text,
        firstCommentText: draft.first_comment_text,
        generatedBy: draft.generatedBy,
        suggestedSlot,
      });
    }

    const allItems = await listSocialQueueItems(120);
    const existingById = body.queueId
      ? allItems.find((x) => x.id === body.queueId)
      : undefined;

    if (action === "update" && !existingById) {
      return NextResponse.json(
        { error: "ไม่พบรายการคิว Facebook ที่ต้องการแก้ไข" },
        { status: 404 }
      );
    }

    const resolvedBlogPostId =
      body.blogPostId ?? existingById?.blog_post_id ?? null;
    const resolvedSlug = String(
      body.slug || existingById?.share_code || ""
    ).trim();
    const resolvedTitle = String(
      body.title || body.h1 || existingById?.title || "บทความ FareTarget"
    ).trim();
    const resolvedCaption = String(
      body.captionText ?? existingById?.caption_text ?? ""
    ).trim();
    const resolvedFirstComment = String(
      body.firstCommentText ??
        existingById?.first_comment_text ??
        (resolvedSlug
          ? buildBlogFirstCommentText({
              slug: resolvedSlug,
              lang: body.lang === "en" ? "en" : body.lang === "de" ? "de" : "th",
            })
          : "")
    ).trim();
    const normalizedImageUrl = normalizePublicFacebookImageUrl(
      String(body.imageUrl ?? existingById?.image_url ?? "").trim()
    );

    if (!resolvedCaption) {
      return NextResponse.json(
        { error: "กรุณากรอกแคปชันสำหรับโพสต์ Facebook" },
        { status: 400 }
      );
    }

    if (!normalizedImageUrl) {
      return NextResponse.json(
        { error: "บทความนี้ยังไม่มีภาพปก (PNG/JPG) สำหรับโพสต์ Facebook" },
        { status: 400 }
      );
    }

    if (/\.svg(\?|$)/i.test(normalizedImageUrl)) {
      return NextResponse.json(
        {
          error:
            "Facebook Graph API ไม่รองรับไฟล์ .svg โดยตรง กรุณาแปลงภาพปกเป็น PNG ก่อนเข้าคิวหรือโพสต์",
        },
        { status: 400 }
      );
    }

    if (action === "queue" || action === "update") {
      if (action === "queue" && resolvedBlogPostId && !body.confirmDuplicate) {
        const duplicate = allItems.find(
          (item) =>
            item.blog_post_id === resolvedBlogPostId &&
            item.id !== body.queueId &&
            (item.status === "approved" ||
              item.status === "pending_review" ||
              item.status === "published")
        );
        if (duplicate) {
          return NextResponse.json(
            {
              duplicate: true,
              existingItem: duplicate,
              error:
                duplicate.status === "published"
                  ? "บทความนี้เคยโพสต์ลง Facebook Page ไปแล้ว"
                  : "บทความนี้อยู่ในคิวรอโพสต์ Facebook แล้ว",
            },
            { status: 409 }
          );
        }
      }

      let resolvedScheduledIso = "";
      if (body.scheduleMode === "manual") {
        const iso = resolveBangkokDateTimeToIso(body.manualDateTime || "");
        if (!iso) {
          return NextResponse.json(
            { error: "รูปแบบวัน-เวลา (Asia/Bangkok) ไม่ถูกต้อง กรุณาเลือกใหม่อีกครั้ง" },
            { status: 400 }
          );
        }
        if (new Date(iso).getTime() < Date.now() - 5 * 60 * 1000) {
          return NextResponse.json(
            { error: "กรุณาเลือกวัน-เวลาตั้งโพสต์ในอนาคต (เวลาประเทศไทย)" },
            { status: 400 }
          );
        }
        resolvedScheduledIso = iso;
      } else if (body.scheduledForIso) {
        const parsed = new Date(body.scheduledForIso);
        if (!Number.isNaN(parsed.getTime()) && parsed.getTime() >= Date.now() - 60 * 1000) {
          resolvedScheduledIso = parsed.toISOString();
        }
      }

      if (!resolvedScheduledIso) {
        const slot = await computeNextConflictFreeFacebookSlot({
          excludeQueueId: body.queueId,
        });
        resolvedScheduledIso = slot.scheduledForIso;
      }

      const nowIso = new Date().toISOString();
      const itemToSave: SocialPostQueueItem = {
        id: existingById?.id || body.queueId || crypto.randomUUID(),
        pillar: existingById?.pillar || "travel_news",
        post_type: existingById?.post_type || "blog_article",
        status: "approved",
        title: resolvedTitle,
        origin: existingById?.origin || "",
        dest: existingById?.dest || "",
        dep_date: resolvedScheduledIso,
        ret_date: existingById?.ret_date ?? null,
        scheduled_for: resolvedScheduledIso,
        lowest_price_thb: existingById?.lowest_price_thb ?? null,
        airline_summary: existingById?.airline_summary || "บทความ FareTarget",
        share_code: resolvedSlug || existingById?.share_code || "blog",
        blog_post_id: resolvedBlogPostId,
        image_url: normalizedImageUrl,
        caption_text: resolvedCaption,
        first_comment_text: resolvedFirstComment,
        fb_page_id: existingById?.fb_page_id || "",
        fb_post_id: existingById?.fb_post_id || "",
        fb_comment_id: existingById?.fb_comment_id || "",
        error_message: "",
        published_at: existingById?.published_at ?? null,
        created_at: existingById?.created_at || nowIso,
        updated_at: nowIso,
      };

      const saved = await saveSocialQueueItemDetailed(itemToSave);
      return NextResponse.json({
        ok: true,
        item: saved.item,
        schemaMissing: saved.schemaMissing,
        slotLabel: formatBangkokSlotLabel(resolvedScheduledIso),
      });
    }

    if (action === "post_now") {
      if (resolvedBlogPostId && !body.confirmDuplicate && !existingById) {
        const alreadyPublished = allItems.find(
          (item) =>
            item.blog_post_id === resolvedBlogPostId &&
            item.status === "published"
        );
        if (alreadyPublished) {
          return NextResponse.json(
            {
              duplicate: true,
              existingItem: alreadyPublished,
              error: "บทความนี้เคยโพสต์ลง Facebook Page ไปแล้ว หากต้องการโพสต์ซ้ำกรุณายืนยันอีกครั้ง",
            },
            { status: 409 }
          );
        }
      }

      if (!isFacebookGraphConfigured()) {
        return NextResponse.json(
          {
            error:
              "ยังไม่ได้ตั้งค่า FB_PAGE_ID และ FB_PAGE_ACCESS_TOKEN กรุณาตรวจสอบ Environment Variables ใน Cloudflare / .env.local",
          },
          { status: 400 }
        );
      }

      const pubResult = await publishToFacebookPageWithFirstComment({
        imageUrl: normalizedImageUrl,
        captionText: resolvedCaption,
        firstCommentText: resolvedFirstComment,
      });

      const nowIso = new Date().toISOString();
      const firstCommentWarning =
        pubResult.published && resolvedFirstComment && !pubResult.commentId
          ? pubResult.error || "โพสต์รูปสำเร็จแล้ว แต่ไม่สามารถแนบคอมเมนต์แรกอัตโนมัติได้"
          : undefined;
      const itemToSave: SocialPostQueueItem = {
        id: existingById?.id || body.queueId || crypto.randomUUID(),
        pillar: existingById?.pillar || "travel_news",
        post_type: existingById?.post_type || "blog_article",
        status: pubResult.published ? "published" : "failed",
        title: resolvedTitle,
        origin: existingById?.origin || "",
        dest: existingById?.dest || "",
        dep_date: existingById?.dep_date ?? null,
        ret_date: existingById?.ret_date ?? null,
        scheduled_for: existingById?.scheduled_for ?? nowIso,
        lowest_price_thb: existingById?.lowest_price_thb ?? null,
        airline_summary: existingById?.airline_summary || "บทความ FareTarget",
        share_code: resolvedSlug || existingById?.share_code || "blog",
        blog_post_id: resolvedBlogPostId,
        image_url: normalizedImageUrl,
        caption_text: resolvedCaption,
        first_comment_text: resolvedFirstComment,
        fb_page_id: (
          pubResult.pageId ||
          process.env.FB_PAGE_ID ||
          existingById?.fb_page_id ||
          ""
        ).trim(),
        fb_post_id: pubResult.postId || existingById?.fb_post_id || "",
        fb_comment_id: pubResult.commentId || existingById?.fb_comment_id || "",
        error_message: pubResult.error || "",
        published_at: pubResult.published ? nowIso : existingById?.published_at ?? null,
        created_at: existingById?.created_at || nowIso,
        updated_at: nowIso,
      };

      const saved = await saveSocialQueueItemDetailed(itemToSave);

      return NextResponse.json(
        {
          ok: pubResult.published,
          item: saved.item,
          schemaMissing: saved.schemaMissing,
          postId: pubResult.postId,
          commentId: pubResult.commentId,
          warning: firstCommentWarning,
          error: pubResult.published ? undefined : pubResult.error,
        },
        { status: pubResult.published ? 200 : 502 }
      );
    }

    return NextResponse.json(
      { error: `Unsupported action: ${action}` },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Blog Facebook queue action failed" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  try {
    const id = req.nextUrl.searchParams.get("id")?.trim() || "";
    if (!id) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }
    const deleted = await deleteSocialQueueItem(id);
    if (!deleted) {
      return NextResponse.json({ error: "ลบรายการคิวไม่สำเร็จ" }, { status: 500 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete queue item" },
      { status: 500 }
    );
  }
}
