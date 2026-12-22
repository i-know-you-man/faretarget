"use client";

import React, { useState } from "react";
import {
  trackAffiliateClick,
  trackBoardingPassDownload,
  trackEvent,
} from "@/lib/analytics";
import { getCardAirportShortName } from "@/lib/catalog";
import { formatPrice } from "@/lib/currency";
import { getT } from "@/lib/i18n";
import type {
  AirportInfo,
  CurrencyCode,
  FlightResultItem,
  LangCode,
} from "@/lib/types";
import {
  buildDealGoRedirectUrl,
  buildDealOgImageUrl,
  formatSingleTicketText,
} from "@/lib/urls";
import { BrandIcon } from "./BrandIcons";

interface BoardingPassCardProps {
  item: FlightResultItem;
  rank: number;
  topCardPriceThb?: number | null;
  secondCardPriceThb: number | null;
  airports: Record<string, AirportInfo>;
  adults: number;
  childrenCount: number;
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  lang: LangCode;
  utmCampaign?: string;
  onShareCard: (text: string, item: FlightResultItem) => void;
}

export function BoardingPassCard({
  item,
  rank,
  topCardPriceThb = null,
  secondCardPriceThb,
  airports,
  adults,
  childrenCount,
  currency,
  rates,
  lang,
  utmCampaign,
  onShareCard,
}: BoardingPassCardProps) {
  const tr = getT(lang);
  const isTh = lang === "th";
  const isDe = lang === "de";
  const itemCurr: CurrencyCode = item.currency || "THB";
  const isRankOne = rank === 1;
  const totalPax = adults + childrenCount;

  const [showLightbox, setShowLightbox] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const isDirect =
    item.stops_label.toLowerCase().includes("direct") ||
    item.stops_label.toLowerCase().includes("nonstop");

  const origShort = getCardAirportShortName(item.origin, airports, lang);
  const destShort = getCardAirportShortName(item.dest_iata, airports, lang);
  const dateLabel =
    item.trip_type === "Round-trip" && item.ret_date
      ? `${item.dep_date} ⇄ ${item.ret_date}`
      : `${item.dep_date} (${tr.oneWay})`;

  const diffThb =
    isRankOne && secondCardPriceThb !== null && item.reference_price !== null
      ? secondCardPriceThb - item.reference_price
      : 0;

  const rankRibbonText = isRankOne
    ? diffThb > 0
      ? isTh
        ? `${tr.rankCheapestSavePrefix} ${formatPrice(diffThb, currency, lang, rates, itemCurr)})`
        : `${tr.rankCheapestSavePrefix} ${formatPrice(diffThb, currency, lang, rates, itemCurr)} vs #2)`
      : tr.rankCheapestSingle
    : isTh
      ? `${tr.rankNthPrefix} ${rank}`
      : `${tr.rankNthPrefix}${rank}`;

  const ticketText = formatSingleTicketText({
    item,
    airports,
    adults,
    children: childrenCount,
    currency,
    lang,
    rates,
    shareBaseUrl: typeof window !== "undefined" ? window.location.origin : "",
  });

  const ogUrl = buildDealOgImageUrl({
    item,
    adults,
    children: childrenCount,
    currency,
  });

  const handleDownloadPng = async (placement: "card" | "lightbox" = "card") => {
    if (!ogUrl) return;
    trackBoardingPassDownload({
      placement,
      origin: item.origin,
      destination: item.dest_iata,
      rank,
      shareCode: item.share_code,
    });
    try {
      const svgText = await fetch(ogUrl).then((r) => r.text());
      const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
      const blobUrl = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 1200;
        canvas.height = 630;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, 1200, 630);
          canvas.toBlob((pngBlob) => {
            if (!pngBlob) return;
            const a = document.createElement("a");
            a.href = URL.createObjectURL(pngBlob);
            a.download = `FareTarget_${item.origin}_${item.dest_iata}_${item.dep_date}.png`;
            a.click();
          }, "image/png");
        }
        URL.revokeObjectURL(blobUrl);
      };
      img.src = blobUrl;
    } catch {
      window.open(ogUrl, "_blank");
    }
  };

  const avHref = buildDealGoRedirectUrl({
    item,
    provider: "aviasales",
    source: "card",
    currency,
    lang,
    adults,
    children: childrenCount,
    utmCampaign,
  });
  const gfHref = buildDealGoRedirectUrl({
    item,
    provider: "google",
    source: "card",
    currency,
    lang,
    adults,
    children: childrenCount,
  });

  const diffVsTopThb =
    !isRankOne &&
    topCardPriceThb !== null &&
    item.reference_price !== null &&
    item.reference_price > topCardPriceThb
      ? item.reference_price - topCardPriceThb
      : 0;

  const compactAirline = item.outbound_airline || item.airline_summary || "-";
  const compactStopText = isDirect ? tr.badgeDirect : tr.badgeTransit;
  const compactDateShort =
    item.trip_type === "Round-trip" && item.ret_date
      ? `${item.dep_date} ⇄ ${item.ret_date}`
      : item.dep_date;

  const articleClass = [
    "ta-dest-card",
    isRankOne ? "rank-1" : "",
    !isRankOne ? (mobileExpanded ? "is-mobile-expanded" : "is-mobile-collapsed") : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article className={articleClass}>
      {!isRankOne && (
        <button
          type="button"
          className="ta-mobile-compact-hdr"
          aria-expanded={mobileExpanded}
          onClick={() => setMobileExpanded((prev) => !prev)}
        >
          <div className="ta-mobile-compact-left">
            <div className="ta-mobile-compact-title">
              <span className="ta-mobile-compact-rank">#{rank}</span>
              <span className="ta-mobile-compact-route">
                {item.origin} ➔ {item.dest_iata}
              </span>
              {diffVsTopThb > 0 && (
                <span className="ta-mobile-compact-diff">
                  +{formatPrice(diffVsTopThb, currency, lang, rates, itemCurr)}
                </span>
              )}
            </div>
            <div className="ta-mobile-compact-sub">
              {compactAirline} • {compactStopText} • {compactDateShort}
            </div>
          </div>
          <div className="ta-mobile-compact-right">
            <span className="ta-mobile-compact-price">
              {formatPrice(item.reference_price, currency, lang, rates, itemCurr)}
            </span>
            <span className="ta-mobile-compact-pill" aria-hidden="true">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  transform: mobileExpanded ? "rotate(180deg)" : "rotate(0deg)",
                  transition: "transform 0.18s ease",
                }}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </span>
          </div>
        </button>
      )}

      <div className={!isRankOne ? "ta-bp-collapsible-body" : "ta-bp-always-open"}>
        {/* 1. Rank Ribbon */}
      {isRankOne ? (
        <div className="ta-rank1-ribbon">
          <BrandIcon name="trophy" size={14} color="#FFFFFF" accent="#FFFFFF" />
          <span>{rankRibbonText}</span>
        </div>
      ) : (
        <div className="ta-rank-secondary-ribbon">
          <BrandIcon name="medal" size={14} color="#475569" accent="#0066FF" />
          <span>{rankRibbonText}</span>
        </div>
      )}

      {/* 2. Dark Navy Boarding Pass Card Header */}
      <div className="ta-card-navy-hdr">
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            fontSize: "0.96rem",
            fontWeight: 800,
            minWidth: 0,
          }}
        >
          <BrandIcon
            name="medal"
            size={15}
            color="#FFFFFF"
            accent={isRankOne ? "#36CE66" : rank === 2 ? "#38BDF8" : "#CBD5E1"}
          />
          <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {rank}. {item.origin} ➔ {item.dest_iata}
          </span>
        </div>
      </div>

      {/* 3. Meta Strip */}
      <div className="ta-bp-meta-strip">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 12.5,
            fontWeight: 600,
            color: "#1E293B",
            flexWrap: "wrap",
          }}
        >
          <BrandIcon name="calendar" size={14} color="#0A192F" accent="#36CE66" />
          <span>{dateLabel}</span>
          {item.day_offset > 0 && (
            <span
              style={{
                color: "#0284C7",
                display: "inline-flex",
                alignItems: "center",
                gap: 3,
              }}
            >
              • <BrandIcon name="bolt" size={12} color="#0284C7" accent="#36CE66" />
              {isTh
                ? `สแกนวันที่ +${item.day_offset} วัน`
                : isDe
                  ? `+${item.day_offset} T. Smart Scan`
                  : `+${item.day_offset}d Smart Scan`}
            </span>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          {isRankOne && (
            <span
              style={{
                background: "#ECFDF5",
                border: "1px solid #A7F3D0",
                color: "#047857",
                fontSize: 11.5,
                fontWeight: 700,
                padding: "2px 8px",
                borderRadius: 999,
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              <BrandIcon name="best_value" size={12} color="#15803D" accent="#36CE66" />
              {tr.badgeBestValue}
            </span>
          )}
          <span
            style={
              isDirect
                ? {
                    background: "#EFF6FF",
                    border: "1px solid #BFDBFE",
                    color: "#1D4ED8",
                    fontSize: 11.5,
                    fontWeight: 700,
                    padding: "2px 8px",
                    borderRadius: 999,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                  }
                : {
                    background: "#F8FAFC",
                    border: "1px solid #CBD5E1",
                    color: "#475569",
                    fontSize: 11.5,
                    fontWeight: 600,
                    padding: "2px 8px",
                    borderRadius: 999,
                  }
            }
          >
            {isDirect && <BrandIcon name="plane_direct" size={12} color="#1D4ED8" accent="#36CE66" />}
            {isDirect ? tr.badgeDirect : tr.badgeTransit}
          </span>
        </div>
      </div>

      {/* 4. Price Row */}
      <div
        style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          borderBottom: "1px solid #EEF1F4",
          paddingBottom: 8,
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <div>
          <span
            style={{
              color: isRankOne ? "#059669" : "#2563EB",
              fontSize: "1.38rem",
              fontWeight: 800,
            }}
          >
            {formatPrice(item.reference_price, currency, lang, rates, itemCurr)}
          </span>{" "}
          <span style={{ fontSize: "0.8rem", color: "#64748B" }}>
            {isTh ? "/ท่าน (ผู้ใหญ่)" : isDe ? "/Person" : "/adult"}
          </span>
        </div>

        {totalPax > 1 && item.reference_price !== null && (
          <div
            style={{
              background: "#F1F5F9",
              color: "#475569",
              border: "1px solid #E2E8F0",
              fontSize: 11,
              fontWeight: 700,
              padding: "3px 9px",
              borderRadius: 9999,
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <BrandIcon name="passengers" size={13} color="#475569" accent="#36CE66" />
            <span>
              {isTh
                ? `ประมาณรวม ${totalPax} ท่าน:`
                : isDe
                  ? `Ca. gesamt ${totalPax} Pers.:`
                  : `Est. ${totalPax} pax:`}{" "}
              <strong style={{ color: "#0A192F" }}>
                {formatPrice(item.reference_price * totalPax, currency, lang, rates, itemCurr)}
              </strong>
            </span>
          </div>
        )}
      </div>

      {/* 5. Visual Boarding Pass Route Timeline */}
      <div className="ta-opt1-container">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
            alignItems: "start",
            gap: 8,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", textAlign: "left", minWidth: 0 }}>
            <span
              style={{
                fontSize: 10,
                fontWeight: 800,
                padding: "2px 7px",
                borderRadius: 9999,
                background: "#F1F5F9",
                color: "#475569",
                border: "1px solid #E2E8F0",
                marginBottom: 2,
              }}
            >
              {isTh ? "ต้นทาง" : isDe ? "Abflug" : "Origin"}
            </span>
            <span style={{ fontSize: 20, fontWeight: 800, color: "#0A192F", lineHeight: 1.15 }}>
              {item.origin}
            </span>
            <span
              style={{
                fontSize: "0.78rem",
                fontWeight: 600,
                color: "#475569",
                lineHeight: 1.375,
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
                overflowWrap: "anywhere",
                wordBreak: "break-word",
                maxWidth: "100%",
                textAlign: "left",
              }}
              title={origShort}
            >
              {origShort}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              paddingTop: 22,
              gap: 4,
              flexShrink: 0,
            }}
          >
            <span style={{ width: 14, borderTop: "1.5px dashed #94A3B8" }} aria-hidden="true" />
            <span
              style={{
                background: "#FFFFFF",
                padding: "2px 5px",
                borderRadius: 9999,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                border: "1px solid #E2E8F0",
              }}
            >
              <BrandIcon
                name={item.trip_type === "Round-trip" ? "swap" : "plane_route"}
                size={15}
                color="#0066FF"
                accent="#36CE66"
              />
            </span>
            <span style={{ width: 14, borderTop: "1.5px dashed #94A3B8" }} aria-hidden="true" />
          </div>

          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", textAlign: "right", minWidth: 0 }}>
            <span
              style={{
                fontSize: 10,
                fontWeight: 800,
                padding: "2px 7px",
                borderRadius: 9999,
                background: "#ECFDF5",
                color: "#047857",
                border: "1px solid #A7F3D0",
                marginBottom: 2,
              }}
            >
              {isTh ? "ปลายทาง" : isDe ? "Ziel" : "Destination"}
            </span>
            <span style={{ fontSize: 20, fontWeight: 800, color: "#0A192F", lineHeight: 1.15 }}>
              {item.dest_iata}
            </span>
            <span
              style={{
                fontSize: "0.78rem",
                fontWeight: 600,
                color: "#475569",
                lineHeight: 1.375,
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
                overflowWrap: "anywhere",
                wordBreak: "break-word",
                maxWidth: "100%",
                textAlign: "right",
              }}
              title={destShort}
            >
              {destShort}
            </span>
          </div>
        </div>

        {/* Airline & Leg Comparison Breakdown */}
        <div
          style={{
            borderTop: "1px solid #EDF2F7",
            paddingTop: 7,
            marginTop: 4,
            fontSize: "0.79rem",
            fontWeight: 600,
            color: "#334155",
            display: "flex",
            flexDirection: "column",
            gap: 3,
          }}
        >
          {item.trip_type === "Round-trip" ? (
            <>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <BrandIcon name="takeoff" size={13} color="#0A192F" accent="#36CE66" />
                <strong>
                  {item.origin} ➔ {item.dest_iata}:
                </strong>{" "}
                <span>
                  {formatPrice(item.outbound_price, currency, lang, rates, itemCurr)} • {item.outbound_airline} (
                  {item.outbound_times})
                </span>
              </div>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <BrandIcon name="landing" size={13} color="#0A192F" accent="#36CE66" />
                <strong>
                  {item.dest_iata} ➔ {item.origin}:
                </strong>{" "}
                <span>
                  {formatPrice(item.return_price, currency, lang, rates, itemCurr)} • {item.return_airline} (
                  {item.return_times})
                </span>
              </div>
              <div style={{ color: "#64748B", fontSize: "0.75rem", display: "inline-flex", alignItems: "center", gap: 5, marginTop: 2 }}>
                <BrandIcon name="info" size={13} color="#0284C7" accent="#38BDF8" />
                <span>
                  {tr.separateLegs} {formatPrice(item.separate_total, currency, lang, rates, itemCurr)} |{" "}
                  {tr.bundledRt} {formatPrice(item.bundled_price, currency, lang, rates, itemCurr)}
                </span>
              </div>
            </>
          ) : (
            <div style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <BrandIcon name="takeoff" size={14} color="#0A192F" accent="#36CE66" />
              <strong>{tr.metricAirline}:</strong>{" "}
              <span style={{ color: "#0A192F", fontWeight: 700 }}>
                {item.outbound_airline || item.airline_summary} ({item.outbound_times || item.times_summary})
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 6. Dynamic OG Deal Card Proof Box (Replaces slow Playwright screenshots) */}
      <div className="ta-shot-box" style={{ background: "#0F172A" }}>
        {ogUrl ? (
          <img
            src={ogUrl}
            alt={`FareTarget ${item.origin} to ${item.dest_iata} fare card`}
            style={{
              width: "100%",
              height: "184px",
              objectFit: "contain",
              display: "block",
            }}
          />
        ) : (
          <div
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#94A3B8",
              fontSize: "0.82rem",
            }}
          >
            {item.origin} ➔ {item.dest_iata}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            trackEvent("boarding_pass_zoom", {
              origin: item.origin,
              destination: item.dest_iata,
              route: `${item.origin}->${item.dest_iata}`,
              rank,
              share_code: item.share_code,
            });
            setShowLightbox(true);
          }}
          title={tr.zoomProof}
          style={{
            position: "absolute",
            top: 8,
            right: 8,
            background: "rgba(10, 25, 47, 0.84)",
            color: "#FFFFFF",
            border: "1px solid rgba(255,255,255,0.32)",
            borderRadius: 8,
            width: 30,
            height: 30,
            cursor: "pointer",
            fontSize: "0.95rem",
          }}
        >
          ⛶
        </button>

        <div
          style={{
            height: 30,
            background: "#F8FAFC",
            borderTop: "1px solid #E2E8F0",
            padding: "2px 10px",
            fontSize: "0.73rem",
            color: "#475569",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: 8,
          }}
        >
          <button
            type="button"
            onClick={() => handleDownloadPng("card")}
            style={{
              background: "#FFFFFF",
              color: "#0A192F",
              border: "1px solid #CBD5E1",
              borderRadius: 999,
              padding: "2px 8px",
              fontSize: "0.7rem",
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            📥 PNG
          </button>
        </div>
      </div>

      {/* 7. Affiliate / Booking Redirect Buttons & Share CTA (Option 2) */}
      <div
        style={{
          fontSize: "0.82rem",
          fontWeight: 700,
          color: "#334155",
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        <BrandIcon name="search" size={14} color="#0A192F" accent="#0066FF" />
        <span>{tr.compareCallout}</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <a
          href={avHref}
          target="_blank"
          rel="sponsored nofollow noopener noreferrer"
          onClick={() =>
            trackAffiliateClick({
              provider: "aviasales",
              placement: "card",
              origin: item.origin,
              destination: item.dest_iata,
              tripType: item.trip_type,
              airline: item.outbound_airline || item.airline_summary,
              rank,
              priceThb: item.reference_price,
              displayCurrency: currency,
              shareCode: item.share_code,
            })
          }
          style={{
            width: "100%",
            background: "#0284C7",
            color: "#FFFFFF",
            border: "1.5px solid #0284C7",
            borderRadius: 10,
            fontWeight: 700,
            fontSize: "0.86rem",
            padding: "10px 12px",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 7,
            textDecoration: "none",
            boxShadow: "0 4px 12px rgba(2, 132, 199, 0.24)",
          }}
        >
          <BrandIcon name="radar_plane" size={18} color="#FFFFFF" accent="#86EFAC" />
          <span>{tr.aviasalesDealCta}</span>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            style={{ flexShrink: 0 }}
          >
            <path d="M7 17 17 7M9 7h8v8" />
          </svg>
        </a>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <a
            href={gfHref}
            target="_blank"
            rel="nofollow noopener noreferrer"
            onClick={() =>
              trackAffiliateClick({
                provider: "google_flights",
                placement: "card",
                origin: item.origin,
                destination: item.dest_iata,
                tripType: item.trip_type,
                airline: item.outbound_airline || item.airline_summary,
                rank,
                priceThb: item.reference_price,
                displayCurrency: currency,
                shareCode: item.share_code,
              })
            }
            style={{
              background: "#FFFFFF",
              color: "#0F172A",
              border: "1.5px solid #CBD5E1",
              borderRadius: 10,
              fontWeight: 700,
              fontSize: "0.86rem",
              fontFamily: "inherit",
              padding: "9px 10px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              textDecoration: "none",
            }}
          >
            <BrandIcon name="search" size={15} color="#0F172A" accent="#36CE66" />
            <span>Google Flights</span>
          </a>

          <button
            type="button"
            onClick={() => onShareCard(ticketText, item)}
            style={{
              background: "#ECFDF5",
              color: "#047857",
              border: "1.5px solid #A7F3D0",
              borderRadius: 10,
              fontWeight: 700,
              fontSize: "0.86rem",
              fontFamily: "inherit",
              padding: "9px 10px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              cursor: "pointer",
            }}
          >
            <BrandIcon name="share" size={14} color="#047857" accent="#36CE66" />
            <span>{tr.shareDealBtn}</span>
          </button>
        </div>
      </div>
      </div>

      {/* Lightbox Modal */}
      {showLightbox && (
        <div
          onClick={() => setShowLightbox(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 99999,
            background: "rgba(15, 23, 42, 0.72)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#FFFFFF",
              borderRadius: 16,
              padding: 20,
              maxWidth: 780,
              width: "100%",
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: "1rem", color: "#0A192F" }}>
                🔍 #{rank} • {item.city_name} ({item.origin} ➔ {item.dest_iata})
              </strong>
              <button
                type="button"
                onClick={() => setShowLightbox(false)}
                style={{
                  border: "none",
                  background: "#F1F5F9",
                  borderRadius: 8,
                  padding: "6px 10px",
                  cursor: "pointer",
                  fontWeight: 700,
                }}
              >
                ✕
              </button>
            </div>
            {ogUrl && (
              <img
                src={ogUrl}
                alt="FareTarget Deal Card"
                style={{ width: "100%", borderRadius: 12, border: "1px solid #E2E8F0" }}
              />
            )}
            <button
              type="button"
              onClick={() => handleDownloadPng("lightbox")}
              style={{
                background: "#0A192F",
                color: "#FFFFFF",
                border: "none",
                borderRadius: 10,
                padding: "10px 16px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              📥 {tr.saveCardImage} (PNG 1200×630)
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
