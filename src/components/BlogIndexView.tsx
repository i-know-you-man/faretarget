import React from "react";
import Link from "next/link";
import { CurrencySwitcher } from "@/components/CurrencySwitcher";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { AdSlot } from "@/components/AdSlot";
import { BrandIcon, TargetAirLogo } from "@/components/BrandIcons";
import { FooterFacebookLink, TrackedLineOaLink, TrackedSeoLink } from "@/components/TrackedLinks";
import {
  BLOG_CATEGORIES,
  BLOG_COPY,
  getBlogIndexPath,
  getBlogPostPath,
  getCategoryLabel,
  getHomeScanPath,
  type BlogLang,
} from "@/lib/blog-i18n";
import { decodeHtmlEntities } from "@/lib/blog-markdown";
import type { BlogPost } from "@/lib/blog-types";

export function BlogIndexView({
  lang,
  posts,
  activeCategory,
  activeTag,
  showLangToggle,
  availableLangs = { th: true, en: true, de: true },
}: {
  lang: BlogLang;
  posts: BlogPost[];
  activeCategory: string;
  activeTag: string;
  showLangToggle: boolean;
  availableLangs?: { th?: boolean; en?: boolean; de?: boolean };
}) {
  const copy = BLOG_COPY[lang];
  const basePath = getBlogIndexPath(lang);
  const homeHref = getHomeScanPath(lang);
  const isDe = lang === "de";

  return (
    <div style={{ minHeight: "100vh", background: "#F4F6F8" }}>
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
              {showLangToggle && (
                <LanguageSwitcher
                  lang={lang}
                  thHref={getBlogIndexPath("th")}
                  enHref={getBlogIndexPath("en")}
                  deHref={getBlogIndexPath("de")}
                  showTh={availableLangs.th !== false}
                  showEn={availableLangs.en !== false}
                  showDe={availableLangs.de !== false}
                />
              )}
              <TrackedSeoLink
                sourceType="blog_index"
                href={homeHref}
                style={{
                  background: "#36CE66",
                  color: "#062814",
                  padding: "7px 15px",
                  borderRadius: 9999,
                  fontWeight: 800,
                  fontSize: "0.84rem",
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <BrandIcon name="radar_plane" size={16} color="#062814" accent="#FFFFFF" />
                <span>{copy.homeScanCta}</span>
              </TrackedSeoLink>
            </div>
          </div>
          <h1 className="ta-h1" style={{ textAlign: "left", fontSize: "clamp(22px, 3vw, 31px)" }}>
            {copy.indexH1}
          </h1>
          <p className="ta-h1-sub" style={{ textAlign: "left", marginBottom: 4 }}>
            {copy.indexSub}
          </p>
        </div>
      </header>

      <main className="ta-main-content" style={{ paddingBottom: 56 }}>
        {/* Category & Tag Filters */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            flexWrap: "wrap",
            marginBottom: 18,
          }}
        >
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {BLOG_CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id && !activeTag;
              const label =
                lang === "de" ? cat.labelDe : lang === "en" ? cat.labelEn : cat.labelTh;
              return (
                <Link
                  key={cat.id}
                  href={
                    cat.id === "all"
                      ? basePath
                      : `${basePath}?category=${encodeURIComponent(cat.id)}`
                  }
                  style={{
                    padding: "7px 14px",
                    borderRadius: 9999,
                    fontSize: "0.84rem",
                    fontWeight: 700,
                    textDecoration: "none",
                    background: active ? "#0A192F" : "#FFFFFF",
                    color: active ? "#FFFFFF" : "#334155",
                    border: active ? "1.5px solid #0A192F" : "1.5px solid #CBD5E1",
                  }}
                >
                  {label}
                </Link>
              );
            })}
          </div>

          {activeTag && (
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: "0.84rem" }}>
              <span>
                {copy.tagFilterLabel} <strong>#{activeTag}</strong>
              </span>
              <Link
                href={basePath}
                style={{ color: "#0284C7", fontWeight: 700, textDecoration: "none" }}
              >
                {copy.clearTagFilter}
              </Link>
            </div>
          )}
        </div>

        {posts.length === 0 ? (
          <div
            style={{
              background: "#FFFFFF",
              border: "1px solid #E2E8F0",
              borderRadius: 16,
              padding: "36px 24px",
              textAlign: "center",
              color: "#475569",
            }}
          >
            <p style={{ margin: "0 0 12px", fontWeight: 700, color: "#0A192F" }}>
              {copy.emptyStateTitle}
            </p>
            <Link href={basePath} style={{ color: "#0284C7", fontWeight: 700 }}>
              {copy.emptyStateReset}
            </Link>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
              gap: 18,
            }}
          >
            {posts.map((post) => {
              const postHref = getBlogPostPath(lang, post.slug);
              return (
                <article
                  key={post.id}
                  style={{
                    background: "#FFFFFF",
                    border: "1.5px solid #E2E8F0",
                    borderRadius: 16,
                    overflow: "hidden",
                    display: "flex",
                    flexDirection: "column",
                    boxShadow: "0 6px 20px rgba(10, 25, 47, 0.05)",
                  }}
                >
                  <Link href={postHref} style={{ display: "block", textDecoration: "none" }}>
                    <div style={{ position: "relative", aspectRatio: "16 / 9", background: "#0A192F" }}>
                      {post.cover_image_url ? (
                        <img
                          src={post.cover_image_url}
                          alt={post.cover_image_alt || post.h1}
                          loading="lazy"
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                            display: "block",
                          }}
                        />
                      ) : null}
                    </div>
                  </Link>

                  <div
                    style={{
                      padding: "16px 18px 18px",
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      flex: 1,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        fontSize: "0.75rem",
                      }}
                    >
                      <span
                        style={{
                          background: "#ECFDF5",
                          color: "#047857",
                          fontWeight: 800,
                          padding: "3px 9px",
                          borderRadius: 999,
                          border: "1px solid #A7F3D0",
                        }}
                      >
                        {getCategoryLabel(post.category, lang)}
                      </span>
                      <span style={{ color: "#64748B", fontWeight: 600 }}>
                        {copy.readMinutesPrefix}
                        {post.reading_minutes} {copy.readMinutesSuffix}
                      </span>
                    </div>

                    <h2 style={{ margin: 0, fontSize: "1.06rem", fontWeight: 800, lineHeight: 1.45, color: "#0A192F" }}>
                      <Link href={postHref} style={{ textDecoration: "none", color: "inherit" }}>
                        {decodeHtmlEntities(post.h1)}
                      </Link>
                    </h2>

                    <p style={{ margin: 0, fontSize: "0.86rem", color: "#475569", lineHeight: 1.6, flex: 1 }}>
                      {decodeHtmlEntities(post.excerpt || post.meta_description)}
                    </p>

                    {post.tags.length > 0 && (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {post.tags.slice(0, 4).map((t) => (
                          <Link
                            key={t}
                            href={`${basePath}?tag=${encodeURIComponent(t)}`}
                            style={{
                              fontSize: "0.73rem",
                              color: "#0284C7",
                              background: "#F0F9FF",
                              border: "1px solid #BAE6FD",
                              padding: "2px 8px",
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

                    <div style={{ paddingTop: 4 }}>
                      <Link
                        href={postHref}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          color: "#0284C7",
                          fontWeight: 800,
                          fontSize: "0.86rem",
                          textDecoration: "none",
                        }}
                      >
                        <span>{copy.readFullPost}</span>
                        <span>➔</span>
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <AdSlot minHeight={100} />

        <footer
          style={{
            marginTop: 28,
            paddingTop: 18,
            borderTop: "1px solid #E2E8F0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            fontSize: "0.8rem",
            color: "#64748B",
          }}
        >
          <div>
            © {new Date().getFullYear()} <strong>FareTarget</strong> (faretarget.com) •{" "}
            {isDe ? "Multi-Airport Flugpreis-Radar" : "Multi-City Flight Radar"}
          </div>
          <nav style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
            {!isDe && (
              <>
                <TrackedLineOaLink
                  placement="footer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    color: "#059669",
                    fontWeight: 700,
                    textDecoration: "none",
                    whiteSpace: "nowrap",
                  }}
                >
                  <BrandIcon name="line_chat" size={14} color="#06C755" accent="#06C755" />
                  <span>LINE OA</span>
                </TrackedLineOaLink>
                <FooterFacebookLink />
              </>
            )}
            <Link href={homeHref} style={{ textDecoration: "none", color: "#475569" }}>
              {isDe ? "Flugsuche" : lang === "en" ? "Flight Radar" : "หน้าสแกนตั๋ว"}
            </Link>
            {isDe ? (
              <>
                <Link href="/de/impressum" style={{ textDecoration: "none", color: "#475569" }}>
                  Impressum
                </Link>
                <Link href="/de/datenschutz" style={{ textDecoration: "none", color: "#475569" }}>
                  Datenschutz
                </Link>
                <Link href="/affiliate-disclosure" style={{ textDecoration: "none", color: "#475569" }}>
                  Affiliate-Hinweis
                </Link>
              </>
            ) : (
              <>
                <Link href="/about" style={{ textDecoration: "none", color: "#475569" }}>
                  {lang === "en" ? "About" : "เกี่ยวกับเรา"}
                </Link>
                <Link href="/contact" style={{ textDecoration: "none", color: "#475569" }}>
                  {lang === "en" ? "Contact Us" : "ติดต่อเรา"}
                </Link>
                <Link href="/privacy" style={{ textDecoration: "none", color: "#475569" }}>
                  {lang === "en" ? "Privacy" : "ความเป็นส่วนตัว"}
                </Link>
                <Link href="/terms" style={{ textDecoration: "none", color: "#475569" }}>
                  {lang === "en" ? "Terms" : "เงื่อนไข"}
                </Link>
                <Link href="/affiliate-disclosure" style={{ textDecoration: "none", color: "#475569" }}>
                  {lang === "en" ? "Affiliate Disclosure" : "การเปิดเผย Affiliate"}
                </Link>
              </>
            )}
          </nav>
        </footer>
      </main>
    </div>
  );
}
