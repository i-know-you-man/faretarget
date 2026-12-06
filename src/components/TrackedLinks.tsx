"use client";

import React from "react";
import Link from "next/link";
import { BrandIcon } from "@/components/BrandIcons";
import { trackAffiliateClick, trackLineOaClick, trackSeoCtaClick } from "@/lib/analytics";

interface TrackedAffiliateLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  provider: "aviasales" | "google_flights" | "skyscanner";
  placement: "card" | "table" | "table_fallback" | "share_page";
  origin: string;
  destination: string;
  tripType?: string;
  airline?: string;
  rank?: number;
  priceThb?: number | null;
  displayCurrency?: string;
  shareCode?: string;
}

export function TrackedAffiliateLink({
  provider,
  placement,
  origin,
  destination,
  tripType,
  airline,
  rank,
  priceThb,
  displayCurrency,
  shareCode,
  onClick,
  children,
  ...rest
}: TrackedAffiliateLinkProps) {
  return (
    <a
      {...rest}
      onClick={(e) => {
        trackAffiliateClick({
          provider,
          placement,
          origin,
          destination,
          tripType,
          airline,
          rank,
          priceThb,
          displayCurrency,
          shareCode,
        });
        onClick?.(e);
      }}
    >
      {children}
    </a>
  );
}

interface TrackedSeoLinkProps {
  href: string;
  sourceType: "blog_post" | "blog_index" | "route_guide" | "share_page" | "home_directory";
  origin?: string;
  destination?: string;
  slug?: string;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

export function TrackedSeoLink({
  href,
  sourceType,
  origin,
  destination,
  slug,
  className,
  style,
  children,
}: TrackedSeoLinkProps) {
  return (
    <Link
      href={href}
      className={className}
      style={style}
      onClick={() => {
        trackSeoCtaClick({
          sourceType,
          targetPath: href,
          origin,
          destination,
          slug,
        });
      }}
    >
      {children}
    </Link>
  );
}

interface TrackedLineOaLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  placement: "header" | "footer" | "about" | "contact" | "blog_post" | "route_guide";
  lineOaId?: string;
}

export function TrackedLineOaLink({
  placement,
  lineOaId = "@463fiumb",
  href,
  onClick,
  children,
  ...rest
}: TrackedLineOaLinkProps) {
  const effectiveHref =
    href || (process.env.NEXT_PUBLIC_LINE_OA_URL || "https://lin.ee/ZDP8erz").trim();
  const effectiveId =
    lineOaId || (process.env.NEXT_PUBLIC_LINE_OA_ID || "@463fiumb").trim();

  return (
    <a
      {...rest}
      href={effectiveHref}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        trackLineOaClick({ placement, lineOaId: effectiveId });
        onClick?.(e);
      }}
    >
      {children}
    </a>
  );
}

export function FooterFacebookLink() {
  return (
    <a
      href="https://www.facebook.com/faretarget"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="FareTarget Facebook Page"
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        color: "#1D4ED8",
        fontWeight: 700,
        textDecoration: "none",
        whiteSpace: "nowrap",
      }}
    >
      <BrandIcon name="facebook" size={14} color="#1877F2" accent="#36CE66" />
      <span>Facebook</span>
    </a>
  );
}
