"use client";

import React, { useState } from "react";

interface ArticleShareBarProps {
  title: string;
  url: string;
  lang: "th" | "en" | "de";
}

export function ArticleShareBar({ title, url, lang }: ArticleShareBarProps) {
  const [copied, setCopied] = useState(false);

  const buildShareUrl = (channel: "facebook" | "x" | "line" | "copy_link") => {
    try {
      const u = new URL(url);
      u.searchParams.set("utm_source", channel);
      u.searchParams.set("utm_medium", "social_share");
      u.searchParams.set("utm_campaign", "blog_share");
      return u.toString();
    } catch {
      return url;
    }
  };

  const encodedTitle = encodeURIComponent(title);
  const fbUrl = encodeURIComponent(buildShareUrl("facebook"));
  const xUrl = encodeURIComponent(buildShareUrl("x"));
  const lineUrl = encodeURIComponent(buildShareUrl("line"));
  const copyUrl = buildShareUrl("copy_link");

  const iconBtnStyle: React.CSSProperties = {
    width: 36,
    height: 36,
    borderRadius: 999,
    border: "1px solid #E2E8F0",
    background: "#FFFFFF",
    color: "#475569",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    textDecoration: "none",
    transition: "all 0.15s ease",
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(copyUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      style={{
        marginTop: 24,
        paddingTop: 18,
        borderTop: "1px solid #E2E8F0",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        flexWrap: "wrap",
      }}
    >
      <span style={{ fontSize: "0.84rem", fontWeight: 700, color: "#64748B" }}>
        {lang === "de" ? "Ratgeber teilen" : lang === "en" ? "Share this guide" : "แชร์บทความนี้"}
      </span>

      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {/* Facebook */}
        <a
          href={`https://www.facebook.com/sharer/sharer.php?u=${fbUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on Facebook"
          title="Facebook"
          style={iconBtnStyle}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z" />
          </svg>
        </a>

        {/* X (Twitter) */}
        <a
          href={`https://twitter.com/intent/tweet?url=${xUrl}&text=${encodedTitle}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on X"
          title="X"
          style={iconBtnStyle}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
        </a>

        {/* LINE */}
        <a
          href={`https://social-plugins.line.me/lineit/share?url=${lineUrl}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share on LINE"
          title="LINE"
          style={iconBtnStyle}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 3C6.48 3 2 6.58 2 11c0 3.92 3.47 7.19 8.15 7.87.32.07.75.21.86.48.1.24.06.62.03.86l-.14.84c-.04.24-.2.95.83.52 1.03-.43 5.56-3.27 7.58-5.6C21.14 14.08 22 12.61 22 11c0-4.42-4.48-8-10-8zm-3.6 10.5H6.2a.6.6 0 0 1-.6-.6V8.6a.6.6 0 0 1 1.2 0v3.7h1.6a.6.6 0 0 1 0 1.2zm2.2 0a.6.6 0 0 1-.6-.6V8.6a.6.6 0 0 1 1.2 0v4.3a.6.6 0 0 1-.6.6zm4.6 0a.6.6 0 0 1-.48-.24l-2.02-2.74v2.38a.6.6 0 0 1-1.2 0V8.6a.6.6 0 0 1 1.08-.36l2.02 2.74V8.6a.6.6 0 0 1 1.2 0v4.3a.6.6 0 0 1-.6.6zm3.2-2.75a.6.6 0 0 1 0 1.2h-1.6v.35h1.6a.6.6 0 0 1 0 1.2h-2.2a.6.6 0 0 1-.6-.6V8.6a.6.6 0 0 1 .6-.6h2.2a.6.6 0 0 1 0 1.2h-1.6v.35h1.6a.6.6 0 0 1 0 1.2h-1.6v.4h1.6z" />
          </svg>
        </a>

        {/* Copy Link */}
        <button
          type="button"
          onClick={() => void handleCopy()}
          aria-label="Copy article link"
          title={lang === "de" ? "Link kopieren" : lang === "en" ? "Copy link" : "คัดลอกลิงก์"}
          style={{
            ...iconBtnStyle,
            width: copied ? "auto" : 36,
            padding: copied ? "0 12px" : 0,
            color: copied ? "#047857" : "#475569",
            borderColor: copied ? "#A7F3D0" : "#E2E8F0",
            background: copied ? "#ECFDF5" : "#FFFFFF",
            fontSize: "0.75rem",
            fontWeight: 700,
            gap: 5,
          }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
          </svg>
          {copied && <span>{lang === "de" ? "Kopiert" : lang === "en" ? "Copied" : "คัดลอกแล้ว"}</span>}
        </button>
      </div>
    </div>
  );
}
