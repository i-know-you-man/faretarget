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
  return buildBlogIndexMetadata("de", {
    th: thPosts.length > 0,
    en: enPosts.length > 0,
    de: dePosts.length > 0,
  });
}

export default async function GermanBlogIndexPage({
  searchParams,
}: {
  searchParams?: Promise<{ category?: string; tag?: string }>;
}) {
  const sp = (searchParams ? await searchParams : {}) || {};
  const activeCategory = sp.category || "all";
  const activeTag = sp.tag || "";

  const [posts, thPosts, enPosts] = await Promise.all([
    listPublishedBlogPosts({
      lang: "de",
      category: activeCategory,
      tag: activeTag || undefined,
    }),
    listPublishedBlogPosts({ lang: "th", limit: 1 }),
    listPublishedBlogPosts({ lang: "en", limit: 1 }),
  ]);

  return (
    <BlogIndexView
      lang="de"
      posts={posts}
      activeCategory={activeCategory}
      activeTag={activeTag}
      showLangToggle={thPosts.length > 0 || enPosts.length > 0}
      availableLangs={{
        th: thPosts.length > 0,
        en: enPosts.length > 0,
        de: true,
      }}
    />
  );
}
