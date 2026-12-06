import type { MetadataRoute } from "next";
import { getBlogPostPath, getFlightGuidePath } from "@/lib/blog-i18n";
import { listPublishedBlogPosts } from "@/lib/blog-store";
import type { BlogPost } from "@/lib/blog-types";
import { SEO_ROUTE_GUIDES } from "@/lib/seo-routes";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://faretarget.com").replace(
    /\/+$/,
    ""
  );
  const now = new Date();
  const blogPosts = await listPublishedBlogPosts({ lang: "all", limit: 400 });

  const thPosts = blogPosts.filter((p) => p.lang !== "en");
  const enPosts = blogPosts.filter((p) => p.lang === "en");
  const hasEnBlog = enPosts.length > 0;

  // Map translation_group_id -> { th?: BlogPost, en?: BlogPost } for hreflang alternates
  const groupMap = new Map<string, { th?: BlogPost; en?: BlogPost }>();
  for (const post of blogPosts) {
    const gid = (post.translation_group_id || "").trim();
    if (!gid) continue;
    const entry = groupMap.get(gid) || {};
    if (post.lang === "en") entry.en = post;
    else entry.th = post;
    groupMap.set(gid, entry);
  }

  const blogEntries: MetadataRoute.Sitemap = blogPosts.map((post) => {
    const lang = post.lang === "en" ? "en" : "th";
    const url = `${siteUrl}${getBlogPostPath(lang, post.slug)}`;
    const gid = (post.translation_group_id || "").trim();
    const pair = gid ? groupMap.get(gid) : undefined;
    const languages =
      pair?.th && pair?.en
        ? {
            th: `${siteUrl}${getBlogPostPath("th", pair.th.slug)}`,
            en: `${siteUrl}${getBlogPostPath("en", pair.en.slug)}`,
          }
        : undefined;

    return {
      url,
      lastModified: new Date(post.updated_at || post.published_at || now),
      changeFrequency: "weekly" as const,
      priority: 0.85,
      ...(languages ? { alternates: { languages } } : {}),
    };
  });

  const routeGuideEntries: MetadataRoute.Sitemap = SEO_ROUTE_GUIDES.flatMap((g) => {
    const thUrl = `${siteUrl}${getFlightGuidePath("th", g.slug)}`;
    const enUrl = `${siteUrl}${getFlightGuidePath("en", g.slug)}`;
    const languages = { th: thUrl, en: enUrl };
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
    ];
  });

  return [
    { url: siteUrl, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    {
      url: `${siteUrl}/blog`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
      ...(hasEnBlog
        ? {
            alternates: {
              languages: { th: `${siteUrl}/blog`, en: `${siteUrl}/en/blog` },
            },
          }
        : {}),
    },
    ...(hasEnBlog
      ? [
          {
            url: `${siteUrl}/en/blog`,
            lastModified: now,
            changeFrequency: "daily" as const,
            priority: 0.85,
            alternates: {
              languages: { th: `${siteUrl}/blog`, en: `${siteUrl}/en/blog` },
            },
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
    ...routeGuideEntries,
    ...blogEntries,
  ];
}
