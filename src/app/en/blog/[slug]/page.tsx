import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogPostDetailView } from "@/components/BlogPostDetailView";
import { BLOG_COPY, buildBlogPostMetadata } from "@/lib/blog-i18n";
import {
  getAlternateLanguagePost,
  getAlternateLanguagePosts,
  getPublishedBlogPostBySlug,
  listPublishedBlogPosts,
} from "@/lib/blog-store";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublishedBlogPostBySlug(slug, "en");
  if (!post) {
    return { title: BLOG_COPY.en.notFoundTitle, robots: { index: false, follow: false } };
  }
  const alternates = await getAlternateLanguagePosts(post);
  return buildBlogPostMetadata(post, alternates);
}

export default async function EnglishBlogPostDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPublishedBlogPostBySlug(slug, "en");
  if (!post) {
    notFound();
  }

  const [alternatePost, alternates, allPosts] = await Promise.all([
    getAlternateLanguagePost(post),
    getAlternateLanguagePosts(post),
    listPublishedBlogPosts({ lang: "en", limit: 4 }),
  ]);
  const relatedPosts = allPosts.filter((p) => p.slug !== post.slug).slice(0, 3);

  return (
    <BlogPostDetailView
      lang="en"
      post={post}
      alternatePost={alternatePost}
      alternates={alternates}
      relatedPosts={relatedPosts}
    />
  );
}
