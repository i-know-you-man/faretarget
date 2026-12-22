import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  auditBlogPostSeo,
  deleteBlogPostById,
  getAdminBlogPostById,
  upsertBlogPost,
} from "@/lib/blog-store";
import { normalizeHtmlTableFragments } from "@/lib/blog-markdown";
import { ensureBlogPostFacebookAutoQueue } from "@/lib/facebook-social";
import type { UpsertBlogPostInput } from "@/lib/blog-types";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const post = await getAdminBlogPostById(id);
  if (!post) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }
  return NextResponse.json({ post, seoAudit: auditBlogPostSeo(post) });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await getAdminBlogPostById(id);
  if (!existing) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  let body: Partial<UpsertBlogPostInput>;
  try {
    body = (await req.json()) as Partial<UpsertBlogPostInput>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  try {
    const nextStatus = body.status ?? existing.status;
    const resolvedPublishedAt =
      body.published_at !== undefined
        ? body.published_at
        : nextStatus === "published" &&
            (existing.status !== "published" ||
              !existing.published_at ||
              Date.parse(existing.published_at) > Date.now())
          ? new Date().toISOString()
          : existing.published_at;

    const merged: UpsertBlogPostInput = {
      id: existing.id,
      slug: body.slug ?? existing.slug,
      status: nextStatus,
      lang: body.lang ?? existing.lang,
      translation_group_id:
        body.translation_group_id !== undefined
          ? body.translation_group_id
          : existing.translation_group_id,
      h1: body.h1 ?? existing.h1,
      meta_title: body.meta_title ?? existing.meta_title,
      meta_description: body.meta_description ?? existing.meta_description,
      og_title: body.og_title !== undefined ? body.og_title : existing.og_title ?? "",
      og_description:
        body.og_description !== undefined
          ? body.og_description
          : existing.og_description ?? "",
      excerpt: body.excerpt ?? existing.excerpt,
      cover_image_url: body.cover_image_url ?? existing.cover_image_url,
      cover_image_alt: body.cover_image_alt ?? existing.cover_image_alt,
      cover_focus: body.cover_focus ?? existing.cover_focus ?? "center",
      category: body.category ?? existing.category,
      tags: body.tags ?? existing.tags,
      content_markdown: normalizeHtmlTableFragments(
        body.content_markdown ?? existing.content_markdown
      ),
      faqs_json: body.faqs_json ?? existing.faqs_json,
      references_json: body.references_json ?? existing.references_json,
      infographic_json:
        body.infographic_json !== undefined
          ? body.infographic_json
          : existing.infographic_json ?? null,
      cta_origin: body.cta_origin ?? existing.cta_origin,
      cta_dest: body.cta_dest ?? existing.cta_dest,
      cta_label: body.cta_label ?? existing.cta_label,
      ai_generated: body.ai_generated ?? existing.ai_generated,
      ai_provider: body.ai_provider ?? existing.ai_provider ?? "",
      admin_notes: body.admin_notes ?? existing.admin_notes,
      author_name: body.author_name ?? existing.author_name,
      reading_minutes: body.reading_minutes ?? existing.reading_minutes,
      published_at: resolvedPublishedAt,
    };

    const updated = await upsertBlogPost(merged);
    if (
      existing.status !== "published" &&
      updated.status === "published" &&
      (body as { autoQueueFacebook?: boolean }).autoQueueFacebook !== false
    ) {
      await ensureBlogPostFacebookAutoQueue({
        id: updated.id,
        slug: updated.slug,
        h1: updated.h1,
        meta_description: updated.meta_description,
        excerpt: updated.excerpt,
        content_markdown: updated.content_markdown,
        lang: updated.lang,
        cover_image_url: updated.cover_image_url,
        published_at: updated.published_at,
      });
    }
    return NextResponse.json({
      post: updated,
      seoAudit: auditBlogPostSeo(updated),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed updating post" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }
  const { id } = await context.params;
  const deleted = await deleteBlogPostById(id);
  if (!deleted) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
