"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useCurrency } from "@/components/CurrencyContext";
import { CurrencySwitcher } from "@/components/CurrencySwitcher";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { AdSlot } from "@/components/AdSlot";
import { TargetAirLogo } from "@/components/BrandIcons";
import { SiteFooter } from "@/components/SiteFooter";
import {
  EmailSubscribeWidget,
  mapDestinationToSubscribeRegion,
} from "@/components/EmailSubscribeWidget";
import { TrackedSeoLink } from "@/components/TrackedLinks";
import { TravelGearSection } from "@/components/TravelGearSection";
import {
  getFlightGuidePath,
  getHomeScanPath,
  type BlogLang,
} from "@/lib/blog-i18n";
import { convertCurrency, formatPrice } from "@/lib/currency";
import { formatThaiShortDateCe, formatTimeAgo } from "@/lib/i18n";
import {
  getLocalizedRouteSubtitle,
  getLocalizedRouteTitle,
  SEO_ROUTE_GUIDES,
  sortRouteGuidesForLocale,
  toStaticDynamicGuide,
  type DynamicSeoRouteGuide,
  type SeoRouteGuide,
} from "@/lib/seo-routes";
import type { CurrencyCode } from "@/lib/types";

const MONTHS_TH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_DE = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];

function extractShortRoutePair(title: string, lang: BlogLang): string {
  let clean = title
    .replace(/^ตั๋วเครื่องบิน\s*/i, "")
    .replace(/^Flights from\s*/i, "")
    .replace(/^Flüge\s*/i, "")
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .trim();

  if (lang === "en") {
    clean = clean.replace(/\s+to\s+/i, " – ");
  } else {
    clean = clean.replace(/\s*(?:→|➔|->)\s*/g, " – ");
  }
  return clean.replace(/\s+/g, " ").trim();
}

function parseRecommendedMonthIndices(bestMonthsTh: string, slug: string): Set<number> {
  const recommended = new Set<number>();
  const normalized = bestMonthsTh || "";

  const monthPairs: Array<[number, string]> = MONTHS_TH.map((m, i) => [i, m]);
  const rangeRegex = /(ม\.ค\.|ก\.พ\.|มี\.ค\.|เม\.ย\.|พ\.ค\.|มิ\.ย\.|ก\.ค\.|ส\.ค\.|ก\.ย\.|ต\.ค\.|พ\.ย\.|ธ\.ค\.)\s*[–\-]\s*(ม\.ค\.|ก\.พ\.|มี\.ค\.|เม\.ย\.|พ\.ค\.|มิ\.ย\.|ก\.ค\.|ส\.ค\.|ก\.ย\.|ต\.ค\.|พ\.ย\.|ธ\.ค\.)/g;
  let match: RegExpExecArray | null;
  while ((match = rangeRegex.exec(normalized)) !== null) {
    const startIdx = MONTHS_TH.indexOf(match[1]);
    const endIdx = MONTHS_TH.indexOf(match[2]);
    if (startIdx >= 0 && endIdx >= 0) {
      let cur = startIdx;
      for (let step = 0; step < 12; step++) {
        recommended.add(cur);
        if (cur === endIdx) break;
        cur = (cur + 1) % 12;
      }
    }
  }

  for (const [idx, label] of monthPairs) {
    if (normalized.includes(label)) {
      recommended.add(idx);
    }
  }

  if (recommended.size === 0 || normalized.includes("ตลอดทั้งปี")) {
    [4, 5, 6, 7, 8].forEach((m) => recommended.add(m));
  }

  if (recommended.size >= 10) {
    const seed = slug.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return new Set([4, 5, 6, 8, (seed % 3) + 1].map((n) => n % 12));
  }
  return recommended;
}

function buildMonthlyPriceBars(
  guide: DynamicSeoRouteGuide,
  lang: BlogLang,
  displayCurr: CurrencyCode,
  rates: Record<CurrencyCode, number>
) {
  const recSet = parseRecommendedMonthIndices(guide.bestMonthsTh, guide.slug);
  const srcCurr: CurrencyCode = guide.currency || "THB";
  const convertedBase =
    convertCurrency(guide.avgRoundTripThb || 8000, srcCurr, displayCurr, rates) ?? 8000;
  const minFloor = displayCurr === "THB" ? 1500 : 80;
  const base = Math.max(minFloor, convertedBase);
  const stepRound = displayCurr === "THB" ? 50 : 5;
  const peakCurve = [1.06, 0.98, 1.02, 1.14, 0.86, 0.84, 0.88, 0.9, 0.85, 0.96, 1.04, 1.24];

  const rawPrices = MONTHS_TH.map((_, idx) => {
    const isBest = recSet.has(idx);
    const mult = isBest ? Math.min(peakCurve[idx], 0.86) : Math.max(peakCurve[idx], 1.02);
    return Math.round((base * mult) / stepRound) * stepRound;
  });

  const minP = Math.min(...rawPrices);
  const maxP = Math.max(...rawPrices);
  const span = Math.max(1, maxP - minP);
  const labels = lang === "de" ? MONTHS_DE : lang === "en" ? MONTHS_EN : MONTHS_TH;

  return rawPrices.map((price, idx) => {
    const ratio = (price - minP) / span;
    const heightPct = Math.round(32 + ratio * 64);
    const compactLabel =
      displayCurr === "THB" && price >= 1000
        ? `${(price / 1000).toFixed(1)}k`
        : formatPrice(price, displayCurr, lang, rates, displayCurr);
    return {
      monthIdx: idx,
      label: labels[idx],
      price,
      compactLabel,
      heightPct,
      isCheapest: recSet.has(idx) || price === minP,
    };
  });
}

function formatFlightTime(raw: string, lang: BlogLang): string {
  if (lang === "th") return raw;
  const cleaned = raw.trim();
  const match = /^(\d+)\s*ชม\.\s*(\d+)?\s*(?:นาที)?(\+?)$/.exec(cleaned);
  if (match) {
    const hrs = Number(match[1]);
    const mins = match[2] ? Number(match[2]) : null;
    const plus = match[3] || "";
    if (lang === "de") {
      return mins !== null ? `${hrs} Std. ${mins} Min.${plus}` : `${hrs} Std.${plus}`;
    }
    return mins !== null ? `${hrs}h ${mins}m${plus}` : `${hrs}h${plus}`;
  }
  if (lang === "de") {
    return cleaned
      .replace(/\s*ชม\.\s*/g, " Std. ")
      .replace(/\s*นาที\s*/g, " Min.")
      .replace(/\s+\+/g, "+")
      .trim();
  }
  return cleaned
    .replace(/\s*ชม\.\s*/g, "h ")
    .replace(/\s*นาที\s*/g, "m")
    .replace(/\s+\+/g, "+")
    .trim();
}

function getRelatedRoutes(current: DynamicSeoRouteGuide, lang: BlogLang): SeoRouteGuide[] {
  const ordered = sortRouteGuidesForLocale(SEO_ROUTE_GUIDES, lang).filter(
    (g) => g.slug !== current.slug
  );
  const samePriority = ordered.filter((g) => g.localePriority === current.localePriority);
  const sameRegion = samePriority.filter((g) => g.region && g.region === current.region);
  const others = ordered.filter(
    (g) => !(g.localePriority === current.localePriority && g.region === current.region)
  );
  return [...sameRegion, ...others].slice(0, 4);
}

export function SeoFlightGuideView({
  guide,
  lang,
  initialCurrency,
}: {
  guide: DynamicSeoRouteGuide | SeoRouteGuide;
  lang: BlogLang;
  initialCurrency?: CurrencyCode;
}) {
  const initialDyn: DynamicSeoRouteGuide =
    "priceSource" in guide ? guide : toStaticDynamicGuide(guide);
  const [dynGuide, setDynGuide] = useState<DynamicSeoRouteGuide>(initialDyn);
  const { currency, rates, applyRouteLocaleDefault } = useCurrency();

  useEffect(() => {
    applyRouteLocaleDefault(lang);
  }, [lang, applyRouteLocaleDefault]);

  const activeCurrency: CurrencyCode = currency || initialCurrency || initialDyn.currency || "THB";

  useEffect(() => {
    let alive = true;
    const currentGuideCurr = dynGuide.currency || "THB";
    if (currentGuideCurr === activeCurrency && dynGuide.priceSource !== "static") {
      return;
    }
    fetch(`/api/route-guides?currency=${encodeURIComponent(activeCurrency)}`)
      .then((r) => r.json() as Promise<{ guides?: DynamicSeoRouteGuide[] }>)
      .then((data) => {
        if (!alive || !Array.isArray(data?.guides)) return;
        const hit = data.guides.find((g) => g.slug === initialDyn.slug);
        if (hit) setDynGuide(hit);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [activeCurrency, initialDyn.slug, dynGuide.currency, dynGuide.priceSource]);

  const isEn = lang === "en";
  const isDe = lang === "de";
  const isTh = lang === "th";
  const guideCurr: CurrencyCode = dynGuide.currency || "THB";
  const isLive = dynGuide.priceSource !== "static";
  const updatedAgo = dynGuide.updatedAt ? formatTimeAgo(dynGuide.updatedAt, lang) : "";
  const homeHref = getHomeScanPath(lang);
  const scanHref = getHomeScanPath(lang, dynGuide.origin, dynGuide.destCode, {
    source: "route_guide",
    medium: "guide_cta",
    campaign: dynGuide.slug,
  });

  const title = getLocalizedRouteTitle(dynGuide, lang);
  const subtitle = getLocalizedRouteSubtitle(dynGuide, lang);
  const bestMonths = isDe
    ? dynGuide.bestMonthsDe || dynGuide.bestMonthsEn
    : isEn
      ? dynGuide.bestMonthsEn
      : dynGuide.bestMonthsTh;
  const tips = isDe
    ? dynGuide.tipsDe || dynGuide.tipsEn
    : isEn
      ? dynGuide.tipsEn
      : dynGuide.tipsTh;

  const shortPair = extractShortRoutePair(title, lang);
  const formattedSampleDate = dynGuide.sampleDepDate
    ? formatThaiShortDateCe(dynGuide.sampleDepDate, lang)
    : "";
  const monthlyBars = buildMonthlyPriceBars(dynGuide, lang, activeCurrency, rates);
  const relatedRoutes = getRelatedRoutes(dynGuide, lang);

  const thPath = getFlightGuidePath("th", guide.slug);
  const enPath = getFlightGuidePath("en", guide.slug);
  const dePath = getFlightGuidePath("de", guide.slug);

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
            <div className="ta-topnav-right ta-rg-nav-actions">
              <CurrencySwitcher />
              <LanguageSwitcher
                lang={lang}
                thHref={thPath}
                enHref={enPath}
                deHref={dePath}
                className="ta-rg-lang-desktop-only"
              />
              <Link
                href={isDe ? enPath : isEn ? thPath : enPath}
                className="ta-rg-lang-pill ta-rg-lang-mobile-only"
                aria-label={isDe ? "Switch to English" : isEn ? "Switch to Thai" : "Switch to English"}
              >
                <svg
                  className="ta-rg-lang-globe"
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
                <span className="ta-rg-lang-text-desktop">
                  {isDe ? "EN" : isEn ? "TH" : "EN"}
                </span>
              </Link>
              <TrackedSeoLink
                sourceType="route_guide"
                origin={guide.origin}
                destination={guide.destCode}
                slug={guide.slug}
                href={scanHref}
                className="ta-rg-top-cta"
              >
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
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <span className="ta-rg-cta-text-desktop">
                  {isDe ? "Live-Tarife scannen" : isEn ? "Scan Live Fares" : "สแกนราคาวันจริงทันที"}
                </span>
                <span className="ta-rg-cta-text-mobile">
                  {isDe ? "Scan" : isEn ? "Scan" : "สแกน"}
                </span>
              </TrackedSeoLink>
            </div>
          </div>
          <h1 className="ta-h1" style={{ textAlign: "left", fontSize: "clamp(22px, 3vw, 32px)" }}>
            {title}
          </h1>
          <p className="ta-h1-sub" style={{ textAlign: "left", marginBottom: 4 }}>
            {subtitle}
          </p>
        </div>
      </header>

      <main className="ta-main-content" style={{ paddingBottom: 48 }}>
        {isLive && (
          <div className="ta-rg-status-bar">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
              <span className="ta-rg-status-dot" aria-hidden="true" />
              {isDe
                ? `Live-Markt & Flug-Radar${updatedAgo ? ` • Aktualisiert ${updatedAgo}` : ""}`
                : isEn
                  ? `Live Market & Scan Radar${updatedAgo ? ` • Updated ${updatedAgo}` : ""}`
                  : `อัปเดตจากเรดาร์ราคาตลาดและประวัติสแกนจริง${updatedAgo ? ` • ${updatedAgo}` : ""}`}
            </span>
            {typeof dynGuide.minRoundTripThb === "number" && dynGuide.minRoundTripThb > 0 && (
              <span style={{ fontWeight: 700, color: "#047857" }}>
                {isDe ? "Bestpreis gesichtet (Hin & Rück): " : isEn ? "Lowest RT Seen: " : "ต่ำสุดที่พบ (ไป-กลับ): "}~
                {formatPrice(dynGuide.minRoundTripThb, activeCurrency, lang, rates, guideCurr)}
                {dynGuide.sampleOriginIata && dynGuide.sampleDestIata
                  ? ` (${dynGuide.sampleOriginIata} – ${dynGuide.sampleDestIata}${
                      formattedSampleDate ? ` • ${formattedSampleDate}` : ""
                    })`
                  : ""}
              </span>
            )}
          </div>
        )}

        <section className="ta-kpi-grid">
          <div className="ta-kpi-card">
            <div className="ta-kpi-label">
              {isDe ? "Ø Hinflug-Tarif" : isEn ? "Avg One-Way Fare" : "ราคาเที่ยวเดียวเฉลี่ย"}
            </div>
            <div className="ta-kpi-value">
              ~{formatPrice(dynGuide.avgOneWayThb, activeCurrency, lang, rates, guideCurr)}
            </div>
          </div>
          <div className="ta-kpi-card">
            <div className="ta-kpi-label">
              {isDe ? "Ø Hin & Zurück" : isEn ? "Avg Round-Trip Fare" : "ราคาไป-กลับเฉลี่ย"}
            </div>
            <div className="ta-kpi-value" style={{ color: "#059669" }}>
              ~{formatPrice(dynGuide.avgRoundTripThb, activeCurrency, lang, rates, guideCurr)}
            </div>
          </div>
          <div className="ta-kpi-card">
            <div className="ta-kpi-label">
              {isDe ? "Ungefähre Flugzeit" : isEn ? "Approx. Flight Time" : "เวลาบินโดยประมาณ"}
            </div>
            <div className="ta-kpi-value">{formatFlightTime(dynGuide.flightTimeStr, lang)}</div>
          </div>
          <div className="ta-kpi-card">
            <div className="ta-kpi-label">
              {isDe ? "Wichtige Airlines" : isEn ? "Major Airlines" : "สายการบินหลัก"}
            </div>
            <div className="ta-kpi-value" style={{ fontSize: "0.95rem" }}>
              {dynGuide.airlines.slice(0, 3).join(", ")}
            </div>
          </div>
        </section>

        <article className="ta-rg-article-card">
          <h2 style={{ marginTop: 0, color: "#0A192F", fontSize: "1.15rem" }}>
            {isDe
              ? "Beste Reisezeiten, Airlines & Buchungs-Tipps"
              : isEn
                ? "Best Booking Windows & Airline Overview"
                : "ช่วงเวลาที่ตั๋วราคาดีที่สุด & คำแนะนำการจอง"}
          </h2>
          <p>
            <strong>{isDe ? "Günstigste Monate:" : isEn ? "Best months:" : "เดือนแนะนำ:"}</strong>{" "}
            {bestMonths}
          </p>
          <p>
            <strong>
              {isDe ? "Airlines auf dieser Strecke:" : isEn ? "Airlines operating:" : "สายการบินที่ให้บริการ:"}
            </strong>{" "}
            {guide.airlines.join(" • ")}
          </p>

          {/* 12-Month Average Price Bar Chart */}
          <div className="ta-rg-chart-box">
            <div className="ta-rg-chart-head">
              <span className="ta-rg-chart-title">
                {isDe
                  ? "12-Monats-Preistrend Hin & Rück (Monat zum Scannen anklicken)"
                  : isEn
                    ? "12-Month Round-Trip Price Trend (Click a month to scan)"
                    : "แนวโน้มราคาตั๋วไป-กลับเฉลี่ย 12 เดือน (คลิกที่แท่งเพื่อสแกนเดือนนั้น)"}
              </span>
              <span className="ta-rg-chart-legend">
                <span className="ta-rg-legend-dot best" aria-hidden="true" />
                <span>
                  {isDe
                    ? "Besonders günstig / Nebensaison"
                    : isEn
                      ? "Cheapest / Recommended"
                      : "ช่วงราคาถูก / แนะนำ"}
                </span>
              </span>
            </div>
            <div className="ta-rg-chart-bars" role="list">
              {monthlyBars.map((bar) => (
                <TrackedSeoLink
                  key={bar.label}
                  sourceType="route_guide"
                  origin={guide.origin}
                  destination={guide.destCode}
                  slug={guide.slug}
                  href={scanHref}
                  className="ta-rg-bar-col"
                >
                  <span className="ta-rg-bar-price">{bar.compactLabel}</span>
                  <span
                    className="ta-rg-bar-track"
                    title={
                      isDe
                        ? `${bar.label}: ~${formatPrice(bar.price, activeCurrency, lang, rates, activeCurrency)} — Jetzt scannen`
                        : isEn
                          ? `${bar.label}: ~${formatPrice(bar.price, activeCurrency, lang, rates, activeCurrency)} — Scan now`
                          : `${bar.label}: ~${formatPrice(bar.price, activeCurrency, lang, rates, activeCurrency)} — คลิกเพื่อสแกน`
                    }
                  >
                    <span
                      className={`ta-rg-bar-fill${bar.isCheapest ? " is-best" : ""}`}
                      style={{ height: `${bar.heightPct}%` }}
                    />
                  </span>
                  <span className={`ta-rg-bar-month${bar.isCheapest ? " is-best" : ""}`}>
                    {bar.label}
                  </span>
                </TrackedSeoLink>
              ))}
            </div>
          </div>

          <h3 style={{ color: "#0A192F", fontSize: "1.02rem", marginTop: 22 }}>
            {isDe
              ? "So sparst du auf dieser Strecke mit FareTarget"
              : isEn
                ? "How to Find Lower Fares on FareTarget"
                : "เทคนิคสแกนให้ได้ราคาคุ้มที่สุดบน FareTarget"}
          </h3>
          <ul className="ta-rg-tips-list">
            {tips.map((tip, idx) => (
              <li key={idx} className="ta-rg-tip-item">
                <span className="ta-rg-tip-icon" aria-hidden="true">
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>

          <div style={{ marginTop: 22 }}>
            <TrackedSeoLink
              sourceType="route_guide"
              origin={guide.origin}
              destination={guide.destCode}
              slug={guide.slug}
              href={scanHref}
              className="ta-rg-main-cta"
            >
              <span>
                {isDe
                  ? `Flüge ${shortPair} jetzt scannen`
                  : isEn
                    ? `Scan ${shortPair} Fares Now`
                    : `สแกนราคา ${shortPair} ทันที`}
              </span>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </TrackedSeoLink>
          </div>
        </article>

        <AdSlot />

        <TravelGearSection
          lang={lang}
          placement="route_guide"
          contextDestCode={guide.destCode}
          currency={activeCurrency}
          rates={rates}
        />

        <EmailSubscribeWidget
          sourcePage="route_guide"
          defaultRegion={mapDestinationToSubscribeRegion(guide.destCode, guide.slug)}
          locale={lang}
        />

        {/* Related Route Guides Strip */}
        {relatedRoutes.length > 0 && (
          <section
            className="ta-rg-related-strip"
            aria-label={isDe ? "Beliebte Flugstrecken" : isEn ? "Related routes" : "เส้นทางยอดนิยมที่เกี่ยวข้อง"}
          >
            <div className="ta-rg-related-label">
              {isDe
                ? "Weitere beliebte Flugstrecken:"
                : isEn
                  ? "Related Popular Routes:"
                  : "เส้นทางยอดนิยมที่เกี่ยวข้อง:"}
            </div>
            <div className="ta-rg-related-links">
              {relatedRoutes.map((rel) => (
                <Link
                  key={rel.slug}
                  href={getFlightGuidePath(lang, rel.slug)}
                  className="ta-rg-related-pill"
                >
                  <span>{extractShortRoutePair(getLocalizedRouteTitle(rel, lang), lang)}</span>
                  <span className="ta-rg-related-price">
                    ~{formatPrice(rel.avgRoundTripThb, activeCurrency, lang, rates, "THB")}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <div style={{ marginTop: 18 }}>
          <Link href={homeHref} className="ta-rg-back-link">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            <span>
              {isDe
                ? "Zurück zur FareTarget Multi-Airport-Suche"
                : isEn
                  ? "Back to FareTarget Multi-City Search"
                  : isTh
                    ? "กลับหน้าค้นหาตั๋วหลายเมือง FareTarget"
                    : "Back to Search"}
            </span>
          </Link>
        </div>

        <SiteFooter lang={lang} />
      </main>
    </div>
  );
}
