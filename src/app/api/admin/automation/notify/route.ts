import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  auditBlogPostSeo,
  getAdminBlogPostById,
  listAdminBlogPosts,
} from "@/lib/blog-store";
import {
  isLineMessagingConfigured,
  sendLineReviewNotification,
} from "@/lib/line-notify";

export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  let body: { postId?: string } = {};
  try {
    body = (await req.json()) as { postId?: string };
  } catch {
    body = {};
  }

  let targetPost = body.postId ? await getAdminBlogPostById(body.postId) : null;
  if (!targetPost) {
    const pending = await listAdminBlogPosts("pending_review");
    targetPost = pending[0] || (await listAdminBlogPosts("all"))[0] || null;
  }

  if (!targetPost) {
    return NextResponse.json({ error: "ไม่พบบทความสำหรับสร้างแจ้งเตือน LINE" }, { status: 404 });
  }

  const audit = auditBlogPostSeo(targetPost);
  const originHeader = req.nextUrl.origin;
  const siteUrlBase =
    process.env.NEXT_PUBLIC_SITE_URL && !originHeader.includes("localhost")
      ? process.env.NEXT_PUBLIC_SITE_URL
      : originHeader;

  const result = await sendLineReviewNotification(targetPost, audit, { siteUrlBase });
  return NextResponse.json({
    configured: isLineMessagingConfigured(),
    postId: targetPost.id,
    slug: targetPost.slug,
    result,
  });
}
