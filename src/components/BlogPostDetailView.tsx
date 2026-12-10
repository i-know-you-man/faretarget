import React from "react";
import Link from "next/link";
import { CurrencySwitcher } from "@/components/CurrencySwitcher";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ArticleShareBar } from "@/components/ArticleShareBar";
import { AdSlot } from "@/components/AdSlot";
import { BlogArticleRenderer } from "@/components/BlogArticleRenderer";
import { BrandIcon, TargetAirLogo } from "@/components/BrandIcons";
import { EmailSubscribeWidget } from "@/components/EmailSubscribeWidget";
import { SiteFooter } from "@/components/SiteFooter";
import { TrackedSeoLink } from "@/components/TrackedLinks";
import {
  BLOG_COPY,
  formatFlightCodeLabel,
  getBlogIndexPath,
  getBlogPostPath,
  getCategoryLabel,
  getHomeScanPath,
  type BlogLang,
} from "@/lib/blog-i18n";
import { decodeHtmlEntities, extractTocFromBlocks, parseBlogMarkdown } from "@/lib/blog-markdown";
import { extractAllFaqItems } from "@/lib/blog-seo-audit";
import type { BlogLangCode, BlogPost } from "@/lib/blog-types";

function formatPublishDate(iso: string | null, lang: BlogLang): string {
  if (!iso) return "";
  try {
    const loc = lang === "de" ? "de-DE" : lang === "en" ? "en-US" : "th-TH";
    return new Intl.DateTimeFormat(loc, {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function BlogPostDetailView({
  lang,
  post,
  alternatePost,
  alternates,
  relatedPosts,
}: {
  lang: BlogLang;
  post: BlogPost;
  alternatePost: BlogPost | null;
  alternates?: Partial<Record<BlogLangCode, BlogPost>>;
  relatedPosts: BlogPost[];
}) {
  const copy = BLOG_COPY[lang];
  const blogIndexHref = getBlogIndexPath(lang);
  const homeHref = getHomeScanPath(lang);
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://faretarget.com").replace(/\/+$/, "");
  const postPath = getBlogPostPath(lang, post.slug);

  const blocks = parseBlogMarkdown(post.content_markdown);
  const toc = extractTocFromBlocks(blocks);

  const altMap: Partial<Record<BlogLangCode, BlogPost>> = {
    ...(alternates || {}),
    ...(alternatePost ? { [alternatePost.lang]: alternatePost } : {}),
  };
  const hasAnyAlternate = Boolean(altMap.th || altMap.en || altMap.de);
  const thHref = lang === "th" ? postPath : altMap.th ? getBlogPostPath("th", altMap.th.slug) : getBlogIndexPath("th");
  const enHref = lang === "en" ? postPath : altMap.en ? getBlogPostPath("en", altMap.en.slug) : getBlogIndexPath("en");
  const deHref = lang === "de" ? postPath : altMap.de ? getBlogPostPath("de", altMap.de.slug) : getBlogIndexPath("de");

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    inLanguage: lang,
    headline: post.h1,
    description: post.meta_description || post.excerpt,
    image: post.cover_image_url
      ? post.cover_image_url.startsWith("http")
        ? post.cover_image_url
        : `${siteUrl}${post.cover_image_url}`
      : undefined,
    datePublished: post.published_at || post.created_at,
    dateModified: post.updated_at,
    author: { "@type": "Organization", name: post.author_name || "FareTarget" },
    publisher: { "@type": "Organization", name: "FareTarget", url: siteUrl },
    mainEntityOfPage: `${siteUrl}${postPath}`,
  };

  const faqItems = extractAllFaqItems(post);
  const faqLd =
    faqItems.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          inLanguage: lang,
          mainEntity: faqItems.map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: { "@type": "Answer", text: f.answer },
          })),
        }
      : null;

  const ctaOrigin = post.cta_origin || "BKK,DMK";
  const ctaHref = getHomeScanPath(lang, ctaOrigin, post.cta_dest, {
    source: "blog",
    medium: "article_cta",
    campaign: post.slug,
  });
  const ctaOriginLabel = formatFlightCodeLabel(ctaOrigin, lang);
  const ctaDestLabel = post.cta_dest ? formatFlightCodeLabel(post.cta_dest, lang) : "";
  const cleanH1 = decodeHtmlEntities(post.h1);

  return (
    <div style={{ minHeight: "100vh", background: "#F4F6F8" }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(articleLd).replace(/</g, "\\u003c"),
        }}
      />
      {faqLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(faqLd).replace(/</g, "\\u003c"),
          }}
        />
      )}

      <header className="ta-hero ta-hero-compact">
        <div className="ta-container">
          <div className="ta-topnav">
            <Link href={homeHref} className="ta-brand">
              <TargetAirLogo size={32} />
              <span>
                FARE<strong>TARGET</strong>
              </span>
            </Link>
            <div className="ta-topnav-right">
              <CurrencySwitcher />
              {hasAnyAlternate && (
                <LanguageSwitcher
                  lang={lang}
                  thHref={thHref}
                  enHref={enHref}
                  deHref={deHref}
                  showTh={lang === "th" || Boolean(altMap.th)}
                  showEn={lang === "en" || Boolean(altMap.en)}
                  showDe={lang === "de" || Boolean(altMap.de)}
                />
              )}
              <Link
                href={blogIndexHref}
                className="ta-glass-select"
                style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}
              >
                {copy.allPostsBtn}
              </Link>
              <Link
                href={homeHref}
                style={{
                  background: "#36CE66",
                  color: "#062814",
                  padding: "7px 15px",
                  borderRadius: 9999,
                  fontWeight: 800,
                  fontSize: "0.84rem",
                  textDecoration: "none",
                }}
              >
                {copy.scanShortCta}
              </Link>
            </div>
          </div>

          <nav
            aria-label="Breadcrumb"
            style={{ fontSize: "0.78rem", color: "rgba(255,255,255,0.82)", marginBottom: 8 }}
          >
            <Link href={homeHref} style={{ textDecoration: "none" }}>
              {copy.breadcrumbHome}
            </Link>{" "}
            /{" "}
            <Link href={blogIndexHref} style={{ textDecoration: "none" }}>
              {copy.breadcrumbBlog}
            </Link>{" "}
            / <span>{getCategoryLabel(post.category, lang)}</span>
          </nav>

          <h1 className="ta-h1" style={{ textAlign: "left", fontSize: "clamp(22px, 3vw, 32px)", lineHeight: 1.32 }}>
            {cleanH1}
          </h1>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              flexWrap: "wrap",
              fontSize: "0.82rem",
              color: "rgba(255,255,255,0.88)",
              marginTop: 8,
            }}
          >
            <span>✍️ {post.author_name || "FareTarget Editorial"}</span>
            {post.published_at && (
              <span>
                📅 {copy.publishedLabel} {formatPublishDate(post.published_at, lang)}
              </span>
            )}
            <span>
              ⏱ {copy.readingPrefix} {post.reading_minutes} {copy.readingUnit}
            </span>
          </div>
        </div>
      </header>

      <main className="ta-main-content" style={{ paddingBottom: 56 }}>
        <article
          style={{
            background: "#FFFFFF",
            border: "1px solid #E2E8F0",
            borderRadius: 18,
            padding: "24px 26px",
            boxShadow: "0 8px 24px rgba(10, 25, 47, 0.05)",
          }}
        >
          {post.cover_image_url && (
            <figure style={{ margin: "0 0 20px", borderRadius: 14, overflow: "hidden", border: "1px solid #E2E8F0", background: "#0A192F" }}>
              <img
                src={post.cover_image_url}
                alt={post.cover_image_alt || post.h1}
                style={{ width: "100%", height: "auto", maxHeight: 620, objectFit: "contain", display: "block", background: "#0A192F" }}
              />
            </figure>
          )}

          {toc.length >= 2 && (
            <nav
              aria-label={copy.tocTitle}
              style={{
                background: "#F8FAFC",
                border: "1px solid #CBD5E1",
                borderRadius: 14,
                padding: "14px 18px",
                marginBottom: 20,
              }}
            >
              <div style={{ fontSize: "0.88rem", fontWeight: 800, color: "#0A192F", marginBottom: 8 }}>
                {copy.tocTitle}
              </div>
              <ul style={{ listStyle: "none", margin: 0, paddingLeft: 4, display: "flex", flexDirection: "column", gap: 5 }}>
                {toc.map((t) => (
                  <li key={t.id} style={{ fontSize: "0.88rem" }}>
                    <a href={`#${t.id}`} style={{ color: "#0284C7", fontWeight: 600, textDecoration: "none" }}>
                      {t.text}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          <BlogArticleRenderer markdown={post.content_markdown} lang={lang} />

          {/* Default Route CTA Card if destination configured */}
          {post.cta_dest && (
            <div
              style={{
                marginTop: 24,
                background: "#F0FDF4",
                border: "1.5px solid #86EFAC",
                borderRadius: 16,
                padding: "16px 20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div>
                <div style={{ fontSize: "0.78rem", fontWeight: 800, color: "#047857" }}>
                  {copy.ctaEyebrow}
                </div>
                <div style={{ fontSize: "0.98rem", fontWeight: 700, color: "#0A192F" }}>
                  {decodeHtmlEntities(post.cta_label || "") ||
                    (lang === "de"
                      ? `Flüge ${ctaOriginLabel} ➔ ${ctaDestLabel} vergleichen`
                      : lang === "en"
                        ? `Scan ${ctaOriginLabel} ➔ ${ctaDestLabel} Fares`
                        : `สแกนตั๋ว ${ctaOriginLabel} ➔ ${ctaDestLabel}`)}
                </div>
              </div>
              <TrackedSeoLink
                sourceType="blog_post"
                origin={ctaOrigin}
                destination={post.cta_dest}
                slug={post.slug}
                href={ctaHref}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  background: "#0284C7",
                  color: "#FFFFFF",
                  padding: "10px 18px",
                  borderRadius: 10,
                  fontWeight: 700,
                  fontSize: "0.88rem",
                  textDecoration: "none",
                }}
              >
                <BrandIcon name="radar_plane" size={17} color="#FFFFFF" accent="#86EFAC" />
                <span>{copy.ctaButton}</span>
              </TrackedSeoLink>
            </div>
          )}

          {/* Minimal Social Share Bar */}
          <ArticleShareBar
            title={post.h1}
            url={`${siteUrl}${postPath}`}
            lang={lang}
          />

          {/* Tags */}
          {post.tags.length > 0 && (
            <div style={{ marginTop: 22, paddingTop: 16, borderTop: "1px solid #E2E8F0", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "#475569" }}>Tags:</span>
              {post.tags.map((t) => (
                <Link
                  key={t}
                  href={`${blogIndexHref}?tag=${encodeURIComponent(t)}`}
                  style={{
                    fontSize: "0.78rem",
                    color: "#0284C7",
                    background: "#F0F9FF",
                    border: "1px solid #BAE6FD",
                    padding: "4px 10px",
                    borderRadius: 999,
                    textDecoration: "none",
                    fontWeight: 600,
                  }}
                >
                  #{t}
                </Link>
              ))}
            </div>
          )}

          {/* FAQs Section */}
          {post.faqs_json.length > 0 && (
            <section style={{ marginTop: 24, paddingTop: 18, borderTop: "1px solid #E2E8F0" }}>
              <h2 style={{ margin: "0 0 12px", fontSize: "1.14rem", fontWeight: 800, color: "#0A192F" }}>
                {copy.faqHeading}
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {post.faqs_json.map((f, fi) => (
                  <div
                    key={fi}
                    style={{
                      background: "#F8FAFC",
                      border: "1px solid #E2E8F0",
                      borderRadius: 12,
                      padding: "12px 15px",
                    }}
                  >
                    <div style={{ fontWeight: 700, color: "#0A192F", fontSize: "0.94rem", marginBottom: 4 }}>
                      {f.question}
                    </div>
                    <div style={{ color: "#334155", fontSize: "0.88rem", lineHeight: 1.65 }}>
                      {f.answer}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* E-E-A-T References */}
          {post.references_json.length > 0 && (
            <section style={{ marginTop: 22, paddingTop: 16, borderTop: "1px solid #E2E8F0" }}>
              <div style={{ fontSize: "0.84rem", fontWeight: 800, color: "#475569", marginBottom: 6 }}>
                {copy.referencesHeading}
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: "0.82rem", color: "#475569", display: "flex", flexDirection: "column", gap: 4 }}>
                {post.references_json.map((r, ri) => (
                  <li key={ri}>
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: "#0284C7", textDecoration: "underline" }}
                    >
                      {r.title || r.url}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>

        <AdSlot minHeight={100} />

        {relatedPosts.length > 0 && (
          <section style={{ marginTop: 24 }}>
            <h2 style={{ fontSize: "1.08rem", fontWeight: 800, color: "#0A192F", marginBottom: 12 }}>
              {copy.relatedHeading}
            </h2>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 14 }}>
              {relatedPosts.map((rp) => (
                <Link
                  key={rp.id}
                  href={getBlogPostPath(lang, rp.slug)}
                  style={{
                    textDecoration: "none",
                    background: "#FFFFFF",
                    border: "1px solid #E2E8F0",
                    borderRadius: 14,
                    padding: "14px 16px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  <strong style={{ color: "#0A192F", fontSize: "0.94rem", lineHeight: 1.4 }}>{rp.h1}</strong>
                  <span style={{ color: "#0284C7", fontSize: "0.8rem", fontWeight: 700 }}>
                    {copy.readMoreShort}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <EmailSubscribeWidget
          sourcePage="blog"
          defaultRegion="all"
          locale={lang}
        />

        <SiteFooter lang={lang} />
      </main>
    </div>
  );
}
