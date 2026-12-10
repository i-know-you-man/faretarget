import React from "react";
import type { Metadata } from "next";
import { BlogIndexView } from "@/components/BlogIndexView";
import { buildBlogIndexMetadata } from "@/lib/blog-i18n";
import { listPublishedBlogPosts } from "@/lib/blog-store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const [enPosts, dePosts] = await Promise.all([
    listPublishedBlogPosts({ lang: "en", limit: 1 }),
    listPublishedBlogPosts({ lang: "de", limit: 1 }),
  ]);
  return buildBlogIndexMetadata("th", {
    th: true,
    en: enPosts.length > 0,
    de: dePosts.length > 0,
  });
}

export default async function BlogIndexPage({
  searchParams,
}: {
  searchParams?: Promise<{ category?: string; tag?: string }>;
}) {
  const sp = (searchParams ? await searchParams : {}) || {};
  const activeCategory = sp.category || "all";
  const activeTag = sp.tag || "";

  const [posts, enPosts, dePosts] = await Promise.all([
    listPublishedBlogPosts({
      lang: "th",
      category: activeCategory,
      tag: activeTag || undefined,
    }),
    listPublishedBlogPosts({ lang: "en", limit: 1 }),
    listPublishedBlogPosts({ lang: "de", limit: 1 }),
  ]);

  return (
    <BlogIndexView
      lang="th"
      posts={posts}
      activeCategory={activeCategory}
      activeTag={activeTag}
      showLangToggle={enPosts.length > 0 || dePosts.length > 0}
      availableLangs={{
        th: true,
        en: enPosts.length > 0,
        de: dePosts.length > 0,
      }}
    />
  );
}
