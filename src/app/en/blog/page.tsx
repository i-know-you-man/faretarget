import React from "react";
import type { Metadata } from "next";
import { BlogIndexView } from "@/components/BlogIndexView";
import { buildBlogIndexMetadata } from "@/lib/blog-i18n";
import { listPublishedBlogPosts } from "@/lib/blog-store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [thPosts, enPosts, dePosts] = await Promise.all([
    listPublishedBlogPosts({ lang: "th", limit: 1 }),
    listPublishedBlogPosts({ lang: "en", limit: 1 }),
    listPublishedBlogPosts({ lang: "de", limit: 1 }),
  ]);
  return buildBlogIndexMetadata("en", {
    th: thPosts.length > 0,
    en: enPosts.length > 0,
    de: dePosts.length > 0,
  });
}

export default async function EnglishBlogIndexPage({
  searchParams,
}: {
  searchParams?: Promise<{ category?: string; tag?: string }>;
}) {
  const sp = (searchParams ? await searchParams : {}) || {};
  const activeCategory = sp.category || "all";
  const activeTag = sp.tag || "";

  const [posts, thPosts, dePosts] = await Promise.all([
    listPublishedBlogPosts({
      lang: "en",
      category: activeCategory,
      tag: activeTag || undefined,
    }),
    listPublishedBlogPosts({ lang: "th", limit: 1 }),
    listPublishedBlogPosts({ lang: "de", limit: 1 }),
  ]);

  return (
    <BlogIndexView
      lang="en"
      posts={posts}
      activeCategory={activeCategory}
      activeTag={activeTag}
      showLangToggle={thPosts.length > 0 || dePosts.length > 0}
      availableLangs={{
        th: thPosts.length > 0,
        en: true,
        de: dePosts.length > 0,
      }}
    />
  );
}
