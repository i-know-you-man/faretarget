import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  type FacebookContentPillar,
  generateDailyFacebookPostDraft,
  isFacebookGraphConfigured,
  listSocialQueueItems,
  publishToFacebookPageWithFirstComment,
  saveSocialQueueItem,
} from "@/lib/facebook-social";

function verifyCronSecret(req: NextRequest): boolean {
  const cronSecret = (process.env.CRON_SECRET || "").trim();
  if (!cronSecret) return false;
  const authHeader = (req.headers.get("authorization") || "").trim();
  const bearer = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerCron = (req.headers.get("x-cron-secret") || "").trim();
  const candidate = bearer || headerCron;
  return Boolean(candidate && candidate === cronSecret);
}

export async function GET(req: NextRequest) {
  const adminAuth = await verifyAdminRequest(req);
  const cronAuthorized = verifyCronSecret(req);
  if (!adminAuth.ok && !cronAuthorized) {
    return NextResponse.json({ error: adminAuth.reason || "Unauthorized" }, { status: 401 });
  }

  const items = await listSocialQueueItems(30);
  return NextResponse.json({
    fbGraphConfigured: isFacebookGraphConfigured(),
    fbPageId: (process.env.FB_PAGE_ID || "").trim() || null,
    items,
  });
}

export async function POST(req: NextRequest) {
  const adminAuth = await verifyAdminRequest(req);
  const cronAuthorized = verifyCronSecret(req);
  if (!adminAuth.ok && !cronAuthorized) {
    return NextResponse.json({ error: adminAuth.reason || "Unauthorized" }, { status: 401 });
  }

  let body: {
    pillar?: FacebookContentPillar;
    routeSlug?: string;
    origin?: string;
    dest?: string;
    depDate?: string;
    retDate?: string;
    autoPublish?: boolean;
  } = {};

  try {
    body = await req.json();
  } catch {
    body = {};
  }

  try {
    const siteBaseUrl =
      process.env.NEXT_PUBLIC_SITE_URL && !req.nextUrl.origin.includes("localhost")
        ? process.env.NEXT_PUBLIC_SITE_URL
        : req.nextUrl.origin;

    const allowedPillars: FacebookContentPillar[] = [
      "daily_deal",
      "split_hack",
      "airport_compare",
      "long_haul_deal",
      "weekend_escape",
    ];
    const pillar: FacebookContentPillar =
      body.pillar && allowedPillars.includes(body.pillar) ? body.pillar : "daily_deal";

    let item = await generateDailyFacebookPostDraft({
      pillar,
      routeSlug: body.routeSlug,
      origin: body.origin,
      dest: body.dest,
      depDate: body.depDate,
      retDate: body.retDate,
      siteBaseUrl,
    });

    let publishResult = null;
    if (body.autoPublish) {
      publishResult = await publishToFacebookPageWithFirstComment({
        imageUrl: item.image_url,
        captionText: item.caption_text,
        firstCommentText: item.first_comment_text,
      });

      item = await saveSocialQueueItem({
        ...item,
        status: publishResult.published ? "published" : item.status,
        fb_page_id: publishResult.pageId || item.fb_page_id,
        fb_post_id: publishResult.postId || "",
        fb_comment_id: publishResult.commentId || "",
        error_message: publishResult.error || "",
        published_at: publishResult.published ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      });
    }

    return NextResponse.json({
      item,
      publishResult,
      fbGraphConfigured: isFacebookGraphConfigured(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed generating daily Facebook post" },
      { status: 500 }
    );
  }
}
