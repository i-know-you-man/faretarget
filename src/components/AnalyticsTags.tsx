"use client";

import React, { useEffect } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";
import { inferPageType, isAdminPath } from "@/lib/analytics";

interface AnalyticsTagsProps {
  gtmId?: string;
  gaId?: string;
}

/**
 * Single-loader tag architecture to avoid duplicate page_view or event firing:
 * - When `gtmId` is configured, loads Google Tag Manager (GTM handles GA4 + tags).
 * - When `gtmId` is unset and `gaId` is configured, falls back to direct `gtag.js`.
 * - Skips loading entirely on `/admin` routes.
 */
export function AnalyticsTags({ gtmId = "", gaId = "" }: AnalyticsTagsProps) {
  const pathname = usePathname() || "/";
  const cleanGtmId = gtmId.trim();
  const cleanGaId = gaId.trim();
  const isAdmin = isAdminPath(pathname);

  const mode: "gtm" | "gtag" | "none" = isAdmin
    ? "none"
    : cleanGtmId
      ? "gtm"
      : cleanGaId
        ? "gtag"
        : "none";

  useEffect(() => {
    if (typeof window === "undefined") return;
    document.documentElement.lang =
      pathname === "/en" || pathname.startsWith("/en/")
        ? "en"
        : pathname === "/de" || pathname.startsWith("/de/")
          ? "de"
          : "th";
    window.__FT_ANALYTICS_MODE__ = mode;

    if (mode === "none") return;

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
      event: "ft_page_context",
      page_path: pathname,
      page_type: inferPageType(pathname),
      page_title: typeof document !== "undefined" ? document.title : "",
    });
  }, [mode, pathname]);

  if (mode === "gtm") {
    const inlineGtm = `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(cleanGtmId)});`;

    return (
      <>
        <Script
          id="ft-gtm-loader"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{ __html: inlineGtm }}
        />
        <noscript>
          <iframe
            src={`https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(cleanGtmId)}`}
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
            title="Google Tag Manager"
          />
        </noscript>
      </>
    );
  }

  if (mode === "gtag") {
    const inlineGtag = `window.dataLayer = window.dataLayer || [];function gtag(){dataLayer.push(arguments);}window.gtag = gtag;gtag('js', new Date());gtag('config', ${JSON.stringify(cleanGaId)});`;

    return (
      <>
        <Script
          id="ft-ga4-src"
          strategy="afterInteractive"
          src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanGaId)}`}
        />
        <Script
          id="ft-ga4-init"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{ __html: inlineGtag }}
        />
      </>
    );
  }

  return null;
}
