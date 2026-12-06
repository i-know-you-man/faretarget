import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://faretarget.com";
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/blog/",
          "/en/blog/",
          "/flights/",
          "/en/flights/",
          "/about",
          "/contact",
          "/privacy",
          "/terms",
          "/affiliate-disclosure",
        ],
        disallow: ["/api/", "/go/", "/admin/"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
