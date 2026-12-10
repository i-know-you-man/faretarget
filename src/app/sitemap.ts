import type { MetadataRoute } from "next";
import { getBlogPostPath, getFlightGuidePath } from "@/lib/blog-i18n";
import { listPublishedBlogPosts } from "@/lib/blog-store";
import type { BlogLangCode, BlogPost } from "@/lib/blog-types";
import { SEO_ROUTE_GUIDES } from "@/lib/seo-routes";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://faretarget.com").replace(
    /\/+$/,
    ""
  );
  const now = new Date();
  const blogPosts = await listPublishedBlogPosts({ lang: "all", limit: 400 });

  const thPosts = blogPosts.filter((p) => p.lang === "th");
  const enPosts = blogPosts.filter((p) => p.lang === "en");
  const dePosts = blogPosts.filter((p) => p.lang === "de");
  const hasEnBlog = enPosts.length > 0;
  const hasDeBlog = dePosts.length > 0;

  // Map translation_group_id -> { th?, en?, de? } for hreflang alternates
  const groupMap = new Map<string, Partial<Record<BlogLangCode, BlogPost>>>();
  for (const post of blogPosts) {
    const gid = (post.translation_group_id || "").trim();
    if (!gid) continue;
    const entry = groupMap.get(gid) || {};
    entry[post.lang] = post;
    groupMap.set(gid, entry);
  }

  const blogEntries: MetadataRoute.Sitemap = blogPosts.map((post) => {
    const url = `${siteUrl}${getBlogPostPath(post.lang, post.slug)}`;
    const gid = (post.translation_group_id || "").trim();
    const pair = gid ? groupMap.get(gid) : undefined;
    const languages: Record<string, string> = {};
    if (pair) {
      if (pair.th) languages.th = `${siteUrl}${getBlogPostPath("th", pair.th.slug)}`;
      if (pair.en) languages.en = `${siteUrl}${getBlogPostPath("en", pair.en.slug)}`;
      if (pair.de) languages.de = `${siteUrl}${getBlogPostPath("de", pair.de.slug)}`;
    }

    return {
      url,
      lastModified: new Date(post.updated_at || post.published_at || now),
      changeFrequency: "weekly" as const,
      priority: 0.85,
      ...(Object.keys(languages).length > 1 ? { alternates: { languages } } : {}),
    };
  });

  const routeGuideEntries: MetadataRoute.Sitemap = SEO_ROUTE_GUIDES.flatMap((g) => {
    const thUrl = `${siteUrl}${getFlightGuidePath("th", g.slug)}`;
    const enUrl = `${siteUrl}${getFlightGuidePath("en", g.slug)}`;
    const deUrl = `${siteUrl}${getFlightGuidePath("de", g.slug)}`;
    const languages = { th: thUrl, en: enUrl, de: deUrl };
    return [
      {
        url: thUrl,
        lastModified: now,
        changeFrequency: "weekly" as const,
        priority: 0.85,
        alternates: { languages },
      },
      {
        url: enUrl,
        lastModified: now,
        changeFrequency: "weekly" as const,
        priority: 0.8,
        alternates: { languages },
      },
      {
        url: deUrl,
        lastModified: now,
        changeFrequency: "weekly" as const,
        priority: g.localePriority === "de" ? 0.9 : 0.78,
        alternates: { languages },
      },
    ];
  });

  const blogIndexLanguages: Record<string, string> = {
    th: `${siteUrl}/blog`,
  };
  if (hasEnBlog) blogIndexLanguages.en = `${siteUrl}/en/blog`;
  if (hasDeBlog) blogIndexLanguages.de = `${siteUrl}/de/blog`;

  const homeLanguages = {
    th: siteUrl,
    en: `${siteUrl}/?lang=en`,
    de: `${siteUrl}/de`,
  };

  return [
    {
      url: siteUrl,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
      alternates: { languages: homeLanguages },
    },
    {
      url: `${siteUrl}/de`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.95,
      alternates: { languages: homeLanguages },
    },
    {
      url: `${siteUrl}/blog`,
      lastModified: now,
      changeFrequency: "daily",
      priority: thPosts.length > 0 ? 0.9 : 0.85,
      ...(Object.keys(blogIndexLanguages).length > 1
        ? { alternates: { languages: blogIndexLanguages } }
        : {}),
    },
    ...(hasEnBlog
      ? [
          {
            url: `${siteUrl}/en/blog`,
            lastModified: now,
            changeFrequency: "daily" as const,
            priority: 0.85,
            alternates: { languages: blogIndexLanguages },
          },
        ]
      : []),
    ...(hasDeBlog
      ? [
          {
            url: `${siteUrl}/de/blog`,
            lastModified: now,
            changeFrequency: "daily" as const,
            priority: 0.85,
            alternates: { languages: blogIndexLanguages },
          },
        ]
      : []),
    { url: `${siteUrl}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/contact`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/privacy`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    { url: `${siteUrl}/terms`, lastModified: now, changeFrequency: "monthly", priority: 0.4 },
    {
      url: `${siteUrl}/affiliate-disclosure`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    { url: `${siteUrl}/de/impressum`, lastModified: now, changeFrequency: "monthly", priority: 0.45 },
    { url: `${siteUrl}/de/datenschutz`, lastModified: now, changeFrequency: "monthly", priority: 0.45 },
    ...routeGuideEntries,
    ...blogEntries,
  ];
}
