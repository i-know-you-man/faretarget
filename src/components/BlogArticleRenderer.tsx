"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AdSlot } from "@/components/AdSlot";
import { BrandIcon } from "@/components/BrandIcons";
import { trackSeoCtaClick } from "@/lib/analytics";
import { getHomeScanPath, type BlogLang } from "@/lib/blog-i18n";
import { sanitizeVisualCopy } from "@/lib/blog-visual-labels";
import {
  parseBlogMarkdown,
  parseInlineTokens,
  type MarkdownBlock,
} from "@/lib/blog-markdown";

function InlineRichText({ text }: { text: string }) {
  const tokens = parseInlineTokens(text);
  return (
    <>
      {tokens.map((tok, i) => {
        if (tok.type === "bold") {
          const inner = parseInlineTokens(tok.value);
          return (
            <strong key={i} style={{ color: "#0A192F", fontWeight: 700 }}>
              {inner.map((sub, si) =>
                sub.type === "link" ? (
                  <a
                    key={si}
                    href={sub.href}
                    target={sub.href.startsWith("/") ? undefined : "_blank"}
                    rel={sub.href.startsWith("/") ? undefined : "noopener noreferrer"}
                    style={{ color: "#0284C7", fontWeight: 700, textDecoration: "underline" }}
                  >
                    {sub.label}
                  </a>
                ) : (
                  <React.Fragment key={si}>{sub.value}</React.Fragment>
                )
              )}
            </strong>
          );
        }
        if (tok.type === "code") {
          return (
            <code
              key={i}
              style={{
                background: "#F1F5F9",
                color: "#0F172A",
                padding: "2px 6px",
                borderRadius: 6,
                fontSize: "0.88em",
                fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              }}
            >
              {tok.value}
            </code>
          );
        }
        if (tok.type === "link") {
          const isInternal = tok.href.startsWith("/");
          if (isInternal) {
            return (
              <Link
                key={i}
                href={tok.href}
                style={{ color: "#0284C7", fontWeight: 700, textDecoration: "underline" }}
              >
                {tok.label}
              </Link>
            );
          }
          return (
            <a
              key={i}
              href={tok.href}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#0284C7", fontWeight: 700, textDecoration: "underline" }}
            >
              {tok.label}
            </a>
          );
        }
        return <React.Fragment key={i}>{tok.value}</React.Fragment>;
      })}
    </>
  );
}

function YouTubeLazyEmbed({ videoId, title }: { videoId: string; title: string }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <figure
      style={{
        margin: "20px 0",
        borderRadius: 14,
        overflow: "hidden",
        border: "1px solid #E2E8F0",
        background: "#0A192F",
      }}
    >
      <div style={{ position: "relative", width: "100%", aspectRatio: "16 / 9" }}>
        {loaded ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
          />
        ) : (
          <button
            type="button"
            onClick={() => setLoaded(true)}
            aria-label={`เล่นวิดีโอ: ${title}`}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              border: 0,
              padding: 0,
              cursor: "pointer",
              background:
                "linear-gradient(135deg, rgba(10,25,47,0.92) 0%, rgba(30,27,75,0.9) 100%)",
              color: "#FFFFFF",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
            }}
          >
            <img
              src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
              alt={title}
              loading="lazy"
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                objectFit: "cover",
                opacity: 0.45,
              }}
            />
            <span
              style={{
                position: "relative",
                zIndex: 2,
                width: 62,
                height: 62,
                borderRadius: "50%",
                background: "#EF4444",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 10px 26px rgba(0,0,0,0.45)",
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="#FFFFFF">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
            <span
              style={{
                position: "relative",
                zIndex: 2,
                background: "rgba(10,25,47,0.82)",
                padding: "5px 14px",
                borderRadius: 999,
                fontSize: "0.84rem",
                fontWeight: 700,
              }}
            >
              ▶ คลิกเพื่อเล่นวิดีโอ: {title}
            </span>
          </button>
        )}
      </div>
    </figure>
  );
}

export function BlogArticleRenderer({
  markdown,
  showAdminWarnings = false,
  lang = "th",
}: {
  markdown: string;
  showAdminWarnings?: boolean;
  lang?: BlogLang;
}) {
  const blocks: MarkdownBlock[] = parseBlogMarkdown(markdown);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, lineHeight: 1.8, color: "#1E293B" }}>
      {blocks.map((block, idx) => {
        if (block.type === "heading") {
          if (block.level === 2) {
            return (
              <h2
                key={idx}
                id={block.id}
                style={{
                  margin: "18px 0 4px",
                  fontSize: "1.28rem",
                  fontWeight: 800,
                  color: "#0A192F",
                  paddingBottom: 6,
                  borderBottom: "2px solid #E2E8F0",
                  scrollMarginTop: 24,
                }}
              >
                {block.text}
              </h2>
            );
          }
          return (
            <h3
              key={idx}
              id={block.id}
              style={{
                margin: "12px 0 2px",
                fontSize: "1.06rem",
                fontWeight: 700,
                color: "#0F172A",
              }}
            >
              {block.text}
            </h3>
          );
        }

        if (block.type === "paragraph") {
          return (
            <p key={idx} style={{ margin: 0, fontSize: "0.98rem" }}>
              <InlineRichText text={block.text} />
            </p>
          );
        }

        if (block.type === "blockquote") {
          return (
            <blockquote
              key={idx}
              style={{
                margin: "6px 0",
                padding: "12px 16px",
                borderLeft: "4px solid #36CE66",
                background: "#F0FDF4",
                borderRadius: "0 12px 12px 0",
                color: "#14532D",
                fontWeight: 600,
              }}
            >
              <InlineRichText text={block.text} />
            </blockquote>
          );
        }

        if (block.type === "list") {
          const Tag = block.ordered ? "ol" : "ul";
          return (
            <Tag
              key={idx}
              style={{
                margin: "4px 0",
                paddingLeft: 22,
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} style={{ fontSize: "0.96rem" }}>
                  <InlineRichText text={item} />
                </li>
              ))}
            </Tag>
          );
        }

        if (block.type === "table") {
          return (
            <div
              key={idx}
              style={{
                overflowX: "auto",
                borderRadius: 12,
                border: "1px solid #CBD5E1",
                margin: "8px 0",
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "0.88rem",
                  background: "#FFFFFF",
                }}
              >
                <thead>
                  <tr style={{ background: "#0A192F", color: "#FFFFFF", textAlign: "left" }}>
                    {block.headers.map((h, hi) => (
                      <th key={hi} style={{ padding: "10px 12px", fontWeight: 700 }}>
                        <InlineRichText text={h} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, ri) => (
                    <tr
                      key={ri}
                      style={{
                        borderTop: "1px solid #E2E8F0",
                        background: ri % 2 === 1 ? "#F8FAFC" : "#FFFFFF",
                      }}
                    >
                      {row.map((cell, ci) => (
                        <td key={ci} style={{ padding: "9px 12px" }}>
                          <InlineRichText text={cell} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (block.type === "image") {
          return (
            <figure
              key={idx}
              style={{
                margin: "14px 0",
                background: "#F8FAFC",
                border: block.missingAlt && showAdminWarnings ? "2px solid #EF4444" : "1px solid #E2E8F0",
                borderRadius: 14,
                overflow: "hidden",
              }}
            >
              <img
                src={block.url}
                alt={
                  block.alt ||
                  (lang === "de"
                    ? "FareTarget Reise-Ratgeber Grafik"
                    : lang === "en"
                      ? "FareTarget travel guide illustration"
                      : "ภาพประกอบบทความ FareTarget")
                }
                loading="lazy"
                style={{
                  width: "100%",
                  height: "auto",
                  display: "block",
                }}
              />
              {(block.caption || (block.missingAlt && showAdminWarnings)) && (
                <figcaption
                  style={{
                    padding: "9px 14px",
                    fontSize: "0.8rem",
                    color: block.missingAlt && showAdminWarnings ? "#B91C1C" : "#475569",
                    background: "#FFFFFF",
                    borderTop: "1px solid #E2E8F0",
                    fontWeight: block.missingAlt && showAdminWarnings ? 700 : 500,
                  }}
                >
                  {block.missingAlt && showAdminWarnings
                    ? "รูปภาพนี้ยังขาด Alt Text (![คำอธิบายภาพ](url)) — กรุณาใส่ก่อน Publish"
                    : block.caption?.trim().toLowerCase() === "faretarget infographic summary"
                      ? block.alt
                        ? `${block.alt}${block.alt.includes("faretarget.com") ? "" : " — faretarget.com"}`
                        : "faretarget.com"
                      : block.caption}
                </figcaption>
              )}
            </figure>
          );
        }

        if (block.type === "scan") {
          const isRoundTrip = block.tripType === "round_trip";
          const href = getHomeScanPath(
            lang,
            block.origin,
            block.dest,
            undefined,
            isRoundTrip ? { tripType: "round_trip", returnDate: block.returnDate } : undefined
          );
          const displayLabel = sanitizeVisualCopy(block.label, lang) || block.label;
          const tripBadgeText = isRoundTrip
            ? lang === "de"
              ? `Hin & Rück${block.returnDate ? ` (${block.returnDate})` : ""}`
              : lang === "en"
                ? `Round-Trip${block.returnDate ? ` (${block.returnDate})` : ""}`
                : `ไป-กลับ${block.returnDate ? ` (${block.returnDate})` : ""}`
            : null;
          return (
            <div
              key={idx}
              style={{
                width: "100%",
                boxSizing: "border-box",
                margin: "16px 0",
                background: "#0A192F",
                border: "1px solid rgba(54, 206, 102, 0.35)",
                borderRadius: 16,
                padding: "18px 22px",
                color: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 16,
                flexWrap: "wrap",
                boxShadow: "0 10px 24px rgba(10, 25, 47, 0.14)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0, flex: "1 1 260px" }}>
                <span
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    background: "rgba(54, 206, 102, 0.14)",
                    border: "1px solid rgba(54, 206, 102, 0.3)",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <BrandIcon name="radar" size={20} color="#36CE66" accent="#FFFFFF" />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      flexWrap: "wrap",
                      fontSize: "0.72rem",
                      color: "#36CE66",
                      fontWeight: 800,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                    }}
                  >
                    <span>FARETARGET LIVE RADAR SCAN</span>
                    {tripBadgeText && (
                      <span
                        style={{
                          fontSize: "0.66rem",
                          letterSpacing: "0.02em",
                          textTransform: "none",
                          padding: "1px 8px",
                          borderRadius: 999,
                          background: "rgba(56, 189, 248, 0.18)",
                          color: "#7DD3FC",
                          border: "1px solid rgba(56, 189, 248, 0.4)",
                        }}
                      >
                        {tripBadgeText}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: "0.98rem", fontWeight: 700, color: "#FFFFFF", lineHeight: 1.4 }}>
                    {displayLabel}
                  </div>
                </div>
              </div>
              <Link
                href={href}
                onClick={() =>
                  trackSeoCtaClick({
                    sourceType: "blog_post",
                    targetPath: href,
                    origin: block.origin,
                    destination: block.dest,
                  })
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  background: "#36CE66",
                  color: "#0A192F",
                  borderRadius: 9999,
                  padding: "10px 20px",
                  fontWeight: 800,
                  fontSize: "0.86rem",
                  textDecoration: "none",
                  whiteSpace: "nowrap",
                  boxShadow: "0 4px 12px rgba(10, 25, 47, 0.2)",
                  flexShrink: 0,
                }}
              >
                <BrandIcon name="radar_plane" size={16} color="#0A192F" accent="#FFFFFF" />
                <span>
                  {lang === "de"
                    ? "Live-Preise scannen"
                    : lang === "en"
                      ? "Scan Live Fares"
                      : "กดสแกนราคาทันที"}
                </span>
              </Link>
            </div>
          );
        }

        if (block.type === "youtube") {
          return <YouTubeLazyEmbed key={idx} videoId={block.videoId} title={block.title} />;
        }

        if (block.type === "image_slot") {
          return (
            <div
              key={idx}
              data-image-slot={block.slot}
              className="image-slot-placeholder"
              style={{
                border: "2px dashed #f59e0b",
                background: "#fffbeb",
                padding: "16px",
                margin: "20px 0",
                borderRadius: "8px",
                color: "#1f2937",
                fontSize: "0.86rem",
                lineHeight: 1.55,
              }}
            >
              {block.lines.length > 0 ? (
                block.lines.map((ln, li) => (
                  <p key={li} style={{ margin: li === 0 ? "0 0 6px" : "4px 0", fontWeight: li === 0 ? 800 : 400 }}>
                    {ln}
                  </p>
                ))
              ) : (
                <p style={{ margin: 0, fontWeight: 700 }}>
                  IMAGE SLOT {block.slot} — วางรูปแทนกล่องนี้ แล้วลบกล่องนี้ก่อน Publish
                </p>
              )}
            </div>
          );
        }

        if (block.type === "ad") {
          return <AdSlot key={idx} minHeight={95} />;
        }

        return null;
      })}
    </div>
  );
}
