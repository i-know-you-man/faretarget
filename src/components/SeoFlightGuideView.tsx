import React from "react";
import Link from "next/link";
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
import { formatThaiShortDateCe, formatTimeAgo } from "@/lib/i18n";
import {
  SEO_ROUTE_GUIDES,
  toStaticDynamicGuide,
  type DynamicSeoRouteGuide,
  type SeoRouteGuide,
} from "@/lib/seo-routes";

const MONTHS_TH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function extractShortRoutePair(title: string, isEn: boolean): string {
  let clean = title
    .replace(/^ตั๋วเครื่องบิน\s*/i, "")
    .replace(/^Flights from\s*/i, "")
    .replace(/\s*\([^)]*\)\s*/g, " ")
    .trim();

  if (isEn) {
    clean = clean.replace(/\s+to\s+/i, " – ");
  } else {
    clean = clean.replace(/\s*(?:→|➔|->)\s*/g, " – ");
  }
  return clean.replace(/\s+/g, " ").trim();
}

function parseRecommendedMonthIndices(bestMonthsTh: string, slug: string): Set<number> {
  const recommended = new Set<number>();
  const normalized = bestMonthsTh || "";

  // Detect explicit ranges like "พ.ค. – ก.ย." or "ต.ค. – เม.ย."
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
    // Default off-peak shoulder months for routes with year-round promos
    [4, 5, 6, 7, 8].forEach((m) => recommended.add(m));
  }

  // Ensure a clean subset (4-6 highlighted months) if nearly all 12 got matched
  if (recommended.size >= 10) {
    const seed = slug.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return new Set([4, 5, 6, 8, (seed % 3) + 1].map((n) => n % 12));
  }
  return recommended;
}

function buildMonthlyPriceBars(guide: DynamicSeoRouteGuide, isEn: boolean) {
  const recSet = parseRecommendedMonthIndices(guide.bestMonthsTh, guide.slug);
  const base = Math.max(1500, guide.avgRoundTripThb || 8000);
  const peakCurve = [1.06, 0.98, 1.02, 1.14, 0.86, 0.84, 0.88, 0.9, 0.85, 0.96, 1.04, 1.24];

  const rawPrices = MONTHS_TH.map((_, idx) => {
    const isBest = recSet.has(idx);
    const mult = isBest ? Math.min(peakCurve[idx], 0.86) : Math.max(peakCurve[idx], 1.02);
    return Math.round((base * mult) / 50) * 50;
  });

  const minP = Math.min(...rawPrices);
  const maxP = Math.max(...rawPrices);
  const span = Math.max(1, maxP - minP);

  return rawPrices.map((price, idx) => {
    const ratio = (price - minP) / span;
    const heightPct = Math.round(32 + ratio * 64);
    return {
      monthIdx: idx,
      label: isEn ? MONTHS_EN[idx] : MONTHS_TH[idx],
      price,
      heightPct,
      isCheapest: recSet.has(idx) || price === minP,
    };
  });
}

function formatFlightTime(raw: string, isEn: boolean): string {
  if (!isEn) return raw;
  const cleaned = raw.trim();
  const match = /^(\d+)\s*ชม\.\s*(\d+)?\s*(?:นาที)?(\+?)$/.exec(cleaned);
  if (match) {
    const hrs = Number(match[1]);
    const mins = match[2] ? Number(match[2]) : null;
    const plus = match[3] || "";
    return mins !== null ? `${hrs}h ${mins}m${plus}` : `${hrs}h${plus}`;
  }
  return cleaned
    .replace(/\s*ชม\.\s*/g, "h ")
    .replace(/\s*นาที\s*/g, "m")
    .replace(/\s+\+/g, "+")
    .trim();
}

function getRelatedRoutes(current: DynamicSeoRouteGuide): SeoRouteGuide[] {
  const sameRegion = SEO_ROUTE_GUIDES.filter(
    (g) => g.slug !== current.slug && g.region && g.region === current.region
  );
  const others = SEO_ROUTE_GUIDES.filter(
    (g) => g.slug !== current.slug && g.region !== current.region
  );
  return [...sameRegion, ...others].slice(0, 4);
}

export function SeoFlightGuideView({
  guide,
  lang,
}: {
  guide: DynamicSeoRouteGuide | SeoRouteGuide;
  lang: BlogLang;
}) {
  const dynGuide: DynamicSeoRouteGuide =
    "priceSource" in guide ? guide : toStaticDynamicGuide(guide);
  const isEn = lang === "en";
  const isLive = dynGuide.priceSource !== "static";
  const updatedAgo = dynGuide.updatedAt ? formatTimeAgo(dynGuide.updatedAt, lang) : "";
  const homeHref = getHomeScanPath(lang);
  const scanHref = getHomeScanPath(lang, dynGuide.origin, dynGuide.destCode, {
    source: "route_guide",
    medium: "guide_cta",
    campaign: dynGuide.slug,
  });
  const switchHref = getFlightGuidePath(isEn ? "th" : "en", dynGuide.slug);
  const title = isEn ? dynGuide.titleEn : dynGuide.titleTh;
  const subtitle = isEn ? dynGuide.subtitleEn : dynGuide.subtitleTh;
  const bestMonths = isEn ? dynGuide.bestMonthsEn : dynGuide.bestMonthsTh;
  const tips = isEn ? dynGuide.tipsEn : dynGuide.tipsTh;
  const unit = isEn ? "THB" : "บาท";
  const shortPair = extractShortRoutePair(title, isEn);
  const formattedSampleDate = dynGuide.sampleDepDate
    ? formatThaiShortDateCe(dynGuide.sampleDepDate, lang)
    : "";
  const monthlyBars = buildMonthlyPriceBars(dynGuide, isEn);
  const relatedRoutes = getRelatedRoutes(dynGuide);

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
              <LanguageSwitcher
                lang={isEn ? "en" : "th"}
                thHref={isEn ? switchHref : `/flights/${guide.slug}`}
                enHref={isEn ? `/en/flights/${guide.slug}` : switchHref}
                className="ta-rg-lang-desktop-only"
              />
              <Link
                href={switchHref}
                className="ta-rg-lang-pill ta-rg-lang-mobile-only"
                aria-label={isEn ? "Switch to Thai" : "เปลี่ยนเป็นภาษาอังกฤษ"}
                title={isEn ? "ภาษาไทย (TH)" : "English (EN)"}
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
                  {isEn ? "ภาษาไทย (TH)" : "English (EN)"}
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
                  {isEn ? "Scan Live Fares" : "สแกนราคาวันจริงทันที"}
                </span>
                <span className="ta-rg-cta-text-mobile">
                  {isEn ? "Scan" : "สแกน"}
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
              {isEn
                ? `Live Market & Scan Radar${updatedAgo ? ` • Updated ${updatedAgo}` : ""}`
                : `อัปเดตจากเรดาร์ราคาตลาดและประวัติสแกนจริง${updatedAgo ? ` • ${updatedAgo}` : ""}`}
            </span>
            {typeof dynGuide.minRoundTripThb === "number" && dynGuide.minRoundTripThb > 0 && (
              <span style={{ fontWeight: 700, color: "#047857" }}>
                {isEn ? "Lowest RT Seen: " : "ต่ำสุดที่พบ (ไป-กลับ): "}~
                {dynGuide.minRoundTripThb.toLocaleString("en-US")} {unit}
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
            <div className="ta-kpi-label">{isEn ? "Avg One-Way Fare" : "ราคาเที่ยวเดียวเฉลี่ย"}</div>
            <div className="ta-kpi-value">
              ~{dynGuide.avgOneWayThb.toLocaleString("en-US")} {unit}
            </div>
          </div>
          <div className="ta-kpi-card">
            <div className="ta-kpi-label">{isEn ? "Avg Round-Trip Fare" : "ราคาไป-กลับเฉลี่ย"}</div>
            <div className="ta-kpi-value" style={{ color: "#059669" }}>
              ~{dynGuide.avgRoundTripThb.toLocaleString("en-US")} {unit}
            </div>
          </div>
          <div className="ta-kpi-card">
            <div className="ta-kpi-label">{isEn ? "Approx. Flight Time" : "เวลาบินโดยประมาณ"}</div>
            <div className="ta-kpi-value">{formatFlightTime(dynGuide.flightTimeStr, isEn)}</div>
          </div>
          <div className="ta-kpi-card">
            <div className="ta-kpi-label">{isEn ? "Major Airlines" : "สายการบินหลัก"}</div>
            <div className="ta-kpi-value" style={{ fontSize: "0.95rem" }}>
              {dynGuide.airlines.slice(0, 3).join(", ")}
            </div>
          </div>
        </section>

        <article className="ta-rg-article-card">
          <h2 style={{ marginTop: 0, color: "#0A192F", fontSize: "1.15rem" }}>
            {isEn
              ? "Best Booking Windows & Airline Overview"
              : "ช่วงเวลาที่ตั๋วราคาดีที่สุด & คำแนะนำการจอง"}
          </h2>
          <p>
            <strong>{isEn ? "Best months:" : "เดือนแนะนำ:"}</strong> {bestMonths}
          </p>
          <p>
            <strong>{isEn ? "Airlines operating:" : "สายการบินที่ให้บริการ:"}</strong>{" "}
            {guide.airlines.join(" • ")}
          </p>

          {/* 12-Month Average Price Bar Chart */}
          <div className="ta-rg-chart-box">
            <div className="ta-rg-chart-head">
              <span className="ta-rg-chart-title">
                {isEn
                  ? "12-Month Round-Trip Price Trend (Click a month to scan)"
                  : "แนวโน้มราคาตั๋วไป-กลับเฉลี่ย 12 เดือน (คลิกที่แท่งเพื่อสแกนเดือนนั้น)"}
              </span>
              <span className="ta-rg-chart-legend">
                <span className="ta-rg-legend-dot best" aria-hidden="true" />
                <span>{isEn ? "Cheapest / Recommended" : "ช่วงราคาถูก / แนะนำ"}</span>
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
                  <span className="ta-rg-bar-price">
                    {(bar.price / 1000).toFixed(1)}k
                  </span>
                  <span
                    className="ta-rg-bar-track"
                    title={
                      isEn
                        ? `${bar.label}: ~${bar.price.toLocaleString("en-US")} ${unit} — Scan now`
                        : `${bar.label}: ~${bar.price.toLocaleString("en-US")} ${unit} — คลิกเพื่อสแกน`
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
            {isEn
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
                {isEn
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
          lang={isEn ? "en" : "th"}
          placement="route_guide"
          contextDestCode={guide.destCode}
        />

        <EmailSubscribeWidget
          sourcePage="route_guide"
          defaultRegion={mapDestinationToSubscribeRegion(guide.destCode, guide.slug)}
          locale={isEn ? "en" : "th"}
        />

        {/* Related Route Guides Strip */}
        {relatedRoutes.length > 0 && (
          <section className="ta-rg-related-strip" aria-label={isEn ? "Related routes" : "เส้นทางยอดนิยมที่เกี่ยวข้อง"}>
            <div className="ta-rg-related-label">
              {isEn ? "Related Popular Routes:" : "เส้นทางยอดนิยมที่เกี่ยวข้อง:"}
            </div>
            <div className="ta-rg-related-links">
              {relatedRoutes.map((rel) => (
                <Link
                  key={rel.slug}
                  href={getFlightGuidePath(lang, rel.slug)}
                  className="ta-rg-related-pill"
                >
                  <span>{extractShortRoutePair(isEn ? rel.titleEn : rel.titleTh, isEn)}</span>
                  <span className="ta-rg-related-price">
                    ~{rel.avgRoundTripThb.toLocaleString("en-US")} {unit}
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
              {isEn
                ? "Back to FareTarget Multi-City Search"
                : "กลับหน้าค้นหาตั๋วหลายเมือง FareTarget"}
            </span>
          </Link>
        </div>

        <SiteFooter lang={isEn ? "en" : "th"} />
      </main>
    </div>
  );
}
