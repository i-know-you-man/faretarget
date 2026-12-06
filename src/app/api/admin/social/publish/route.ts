import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  listSocialQueueItems,
  publishToFacebookPageWithFirstComment,
  saveSocialQueueItem,
} from "@/lib/facebook-social";

export async function POST(req: NextRequest) {
  const adminAuth = await verifyAdminRequest(req);
  if (!adminAuth.ok) {
    return NextResponse.json({ error: adminAuth.reason || "Unauthorized" }, { status: 401 });
  }

  let body: {
    queueId?: string;
    imageUrl?: string;
    captionText?: string;
    firstCommentText?: string;
    pageIdOverride?: string;
    pageAccessTokenOverride?: string;
  } = {};

  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const imageUrl = String(body.imageUrl || "").trim();
  const captionText = String(body.captionText || "").trim();
  const firstCommentText = String(body.firstCommentText || "").trim();

  if (!imageUrl || !captionText) {
    return NextResponse.json(
      { error: "กรุณาระบุทั้งรูปภาพ (imageUrl) และข้อความแคปชัน (captionText)" },
      { status: 400 }
    );
  }

  const result = await publishToFacebookPageWithFirstComment({
    imageUrl,
    captionText,
    firstCommentText,
    pageIdOverride: body.pageIdOverride,
    pageAccessTokenOverride: body.pageAccessTokenOverride,
  });

  if (body.queueId) {
    const items = await listSocialQueueItems(100);
    const found = items.find((i) => i.id === body.queueId);
    if (found) {
      await saveSocialQueueItem({
        ...found,
        image_url: imageUrl,
        caption_text: captionText,
        first_comment_text: firstCommentText,
        status: result.published ? "published" : result.mode === "error" ? "failed" : found.status,
        fb_page_id: result.pageId || found.fb_page_id,
        fb_post_id: result.postId || found.fb_post_id,
        fb_comment_id: result.commentId || found.fb_comment_id,
        error_message: result.error || "",
        published_at: result.published ? new Date().toISOString() : found.published_at,
        updated_at: new Date().toISOString(),
      });
    }
  }

  return NextResponse.json({ result });
}
