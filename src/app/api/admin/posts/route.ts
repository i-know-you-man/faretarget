import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  auditBlogPostSeo,
  isSupabaseBlogPersistenceEnabled,
  listAdminBlogPosts,
  upsertBlogPost,
} from "@/lib/blog-store";
import { normalizeHtmlTableFragments } from "@/lib/blog-markdown";
import { ensureBlogPostFacebookAutoQueue } from "@/lib/facebook-social";
import type { UpsertBlogPostInput } from "@/lib/blog-types";

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  try {
    const status = req.nextUrl.searchParams.get("status") || "all";
    const allPosts = await listAdminBlogPosts("all");
    const counts = {
      all: allPosts.length,
      pending_review: allPosts.filter(
        (p) => p.status === "pending_review" || p.status === "scheduled" || p.status === "approved"
      ).length,
      draft: allPosts.filter((p) => p.status === "draft").length,
      published: allPosts.filter((p) => p.status === "published").length,
      archived: allPosts.filter((p) => p.status === "archived").length,
    };

    const posts =
      status === "all" ? allPosts : allPosts.filter((p) => p.status === status);

    return NextResponse.json({
      posts,
      counts,
      storageMode: isSupabaseBlogPersistenceEnabled() ? "supabase" : "local_dev",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed listing blog posts" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  let body: UpsertBlogPostInput;
  try {
    body = (await req.json()) as UpsertBlogPostInput;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (!body || !String(body.h1 || "").trim()) {
    return NextResponse.json({ error: "กรุณาระบุหัวข้อบทความ (h1)" }, { status: 400 });
  }

  try {
    const defaultStatus = body.status || (body.ai_generated ? "pending_review" : "draft");
    const saved = await upsertBlogPost({
      ...body,
      content_markdown: normalizeHtmlTableFragments(body.content_markdown || ""),
      status: defaultStatus,
    });
    if (
      saved.status === "published" &&
      (body as { autoQueueFacebook?: boolean }).autoQueueFacebook !== false
    ) {
      await ensureBlogPostFacebookAutoQueue({
        id: saved.id,
        slug: saved.slug,
        h1: saved.h1,
        meta_description: saved.meta_description,
        excerpt: saved.excerpt,
        content_markdown: saved.content_markdown,
        lang: saved.lang,
        cover_image_url: saved.cover_image_url,
        published_at: saved.published_at,
      });
    }
    return NextResponse.json(
      { post: saved, seoAudit: auditBlogPostSeo(saved) },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed saving draft" },
      { status: 400 }
    );
  }
}
