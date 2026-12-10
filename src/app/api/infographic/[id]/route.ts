import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  getAdminBlogPostById,
  getPublishedBlogPostBySlug,
} from "@/lib/blog-store";
import { buildInfographicSvg } from "@/lib/infographic-generator";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const cleanId = (id || "").replace(/\.svg$/i, "").trim();
  if (!cleanId) {
    return NextResponse.json({ error: "Missing infographic id" }, { status: 400 });
  }

  let post = await getPublishedBlogPostBySlug(cleanId);
  if (!post) {
    const auth = await verifyAdminRequest(req);
    const adminPost = await getAdminBlogPostById(cleanId);
    if (adminPost && (adminPost.status === "published" || auth.ok)) {
      post = adminPost;
    }
  }

  if (!post || !post.infographic_json) {
    return NextResponse.json({ error: "Infographic not found" }, { status: 404 });
  }

  const lang = post.lang === "en" ? "en" : post.lang === "de" ? "de" : "th";
  const svg = buildInfographicSvg(post.infographic_json, lang);
  return new NextResponse(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": post.status === "published" ? "public, max-age=3600" : "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
