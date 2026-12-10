import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { buildBlogCoverSvg } from "@/lib/blog-cover-generator";
import {
  getAdminBlogPostById,
  getPublishedBlogPostBySlug,
} from "@/lib/blog-store";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const cleanId = (id || "").replace(/\.svg$/i, "").trim();
  if (!cleanId) {
    return NextResponse.json({ error: "Missing cover id" }, { status: 400 });
  }

  let post = await getPublishedBlogPostBySlug(cleanId);
  if (!post) {
    const auth = await verifyAdminRequest(req);
    const adminPost = await getAdminBlogPostById(cleanId);
    if (adminPost && (adminPost.status === "published" || auth.ok)) {
      post = adminPost;
    }
  }

  if (!post) {
    return NextResponse.json({ error: "Blog post not found" }, { status: 404 });
  }

  const firstBarPrice =
    post.infographic_json?.bars && post.infographic_json.bars.length > 0
      ? Number(post.infographic_json.bars[0].priceThb || 0)
      : null;

  const svg = buildBlogCoverSvg({
    h1: post.h1,
    category: post.category,
    lang: post.lang === "en" ? "en" : post.lang === "de" ? "de" : "th",
    ctaOrigin: post.cta_origin,
    ctaDest: post.cta_dest,
    priceHintThb: firstBarPrice && firstBarPrice > 0 ? firstBarPrice : null,
  });

  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": post.status === "published" ? "public, max-age=3600" : "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
