"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { trackGearAffiliateClick, trackGearDestinationSelect } from "@/lib/analytics";
import { FALLBACK_EXCHANGE_RATES, formatPrice } from "@/lib/currency";
import {
  ALL_GEAR_PROVINCES,
  DEFAULT_GEAR_PRODUCTS,
  findGearProvinceBySlug,
  GEAR_MERCHANT_META,
  GEAR_REGIONS,
  resolveGearContextFromFlightCode,
  resolveWaterfallGearCards,
  searchGearProvinces,
  type GearCategory,
  type GearPlacement,
  type GearProduct,
  type GearProvinceOption,
  type GearResolvedCard,
} from "@/lib/gear-catalog";
import type { CurrencyCode, LangCode } from "@/lib/types";

const COUNTRY_TABS = [
  { id: "TH", code: "TH", th: "เที่ยวไทย", en: "Thailand" },
  { id: "JP", code: "JP", th: "ญี่ปุ่น", en: "Japan" },
  { id: "KR", code: "KR", th: "เกาหลี", en: "Korea" },
  { id: "VN", code: "VN", th: "เวียดนาม", en: "Vietnam" },
  { id: "OTHER", code: "", th: "อื่นๆ", en: "More" },
];

export function TravelGearSection({
  lang,
  placement,
  contextDestCode,
  currency = "THB",
  rates = FALLBACK_EXCHANGE_RATES,
}: {
  lang: LangCode;
  placement: GearPlacement;
  contextDestCode?: string | null;
  currency?: CurrencyCode;
  rates?: Record<string, number>;
}) {
  const isTh = lang === "th";

  const initialCtx = useMemo(
    () => resolveGearContextFromFlightCode(contextDestCode),
    [contextDestCode]
  );

  const [products, setProducts] = useState<GearProduct[]>(DEFAULT_GEAR_PRODUCTS);
  const [countryCode, setCountryCode] = useState<string>(initialCtx.countryCode);
  const [regionSlug, setRegionSlug] = useState<string>(initialCtx.regionSlug);
  const [provinceSlug, setProvinceSlug] = useState<string>(initialCtx.provinceSlug);
  const [category, setCategory] = useState<GearCategory | "all">("all");
  const [query, setQuery] = useState<string>("");
  const [dropdownOpen, setDropdownOpen] = useState<boolean>(false);
  const userTouchedRef = useRef<boolean>(false);

  // Fetch live Supabase catalog once (falls back seamlessly to DEFAULT_GEAR_PRODUCTS)
  useEffect(() => {
    let cancelled = false;
    fetch("/api/gear")
      .then((res) => (res.ok ? res.json() : null))
      .then((raw) => {
        const json = raw as { products?: GearProduct[] } | null;
        if (!cancelled && json?.products && Array.isArray(json.products) && json.products.length > 0) {
          setProducts(json.products);
        }
      })
      .catch(() => {
        // Keep default catalog silently
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-sync context when user scans a flight, unless user manually picked a province
  useEffect(() => {
    if (userTouchedRef.current || !contextDestCode) return;
    const nextCtx = resolveGearContextFromFlightCode(contextDestCode);
    setCountryCode(nextCtx.countryCode);
    setRegionSlug(nextCtx.regionSlug);
    setProvinceSlug(nextCtx.provinceSlug);
  }, [contextDestCode]);

  const thRegions = useMemo(
    () => GEAR_REGIONS.filter((r) => r.countryCode === "TH"),
    []
  );

  const visibleProvinces = useMemo(() => {
    if (countryCode === "TH") {
      if (regionSlug === "ALL") {
        return thRegions.flatMap((r) => r.provinces.slice(0, 2));
      }
      return thRegions.find((r) => r.slug === regionSlug)?.provinces || thRegions[0].provinces;
    }
    if (countryCode === "OTHER") {
      return GEAR_REGIONS.find((r) => r.slug === "asia-other")?.provinces || [];
    }
    return GEAR_REGIONS.find((r) => r.countryCode === countryCode)?.provinces || [];
  }, [countryCode, regionSlug, thRegions]);

  const dropdownMatches = useMemo(
    () => searchGearProvinces(query, countryCode),
    [query, countryCode]
  );

  const activeProvince = useMemo(
    () => findGearProvinceBySlug(provinceSlug),
    [provinceSlug]
  );

  const resolvedCards = useMemo(
    () =>
      resolveWaterfallGearCards({
        products,
        countryCode,
        regionSlug,
        provinceSlug,
        category,
        lang,
        placement,
        limit: 4,
      }),
    [products, countryCode, regionSlug, provinceSlug, category, lang, placement]
  );

  const handleSelectCountry = (nextCountry: string) => {
    userTouchedRef.current = true;
    setCountryCode(nextCountry);
    setCategory("all");
    if (nextCountry === "TH") {
      setRegionSlug("th-south");
      setProvinceSlug("phuket");
    } else if (nextCountry === "JP") {
      setRegionSlug("jp");
      setProvinceSlug("tokyo");
    } else if (nextCountry === "KR") {
      setRegionSlug("kr");
      setProvinceSlug("seoul");
    } else if (nextCountry === "VN") {
      setRegionSlug("vn");
      setProvinceSlug("da-nang");
    } else {
      setRegionSlug("asia-other");
      setProvinceSlug("taipei");
    }
    trackGearDestinationSelect({
      countryCode: nextCountry,
      language: lang,
    });
  };

  const handleSelectRegion = (nextRegion: string) => {
    userTouchedRef.current = true;
    setRegionSlug(nextRegion);
    setProvinceSlug("");
    trackGearDestinationSelect({
      countryCode,
      regionSlug: nextRegion,
      language: lang,
    });
  };

  const handleSelectProvince = (prov: GearProvinceOption) => {
    userTouchedRef.current = true;
    const normalizedCountry = ["TH", "JP", "KR", "VN"].includes(prov.countryCode)
      ? prov.countryCode
      : "OTHER";
    setCountryCode(normalizedCountry);
    setRegionSlug(prov.regionSlug);
    setProvinceSlug(prov.slug);
    setQuery("");
    setDropdownOpen(false);
    trackGearDestinationSelect({
      countryCode: normalizedCountry,
      regionSlug: prov.regionSlug,
      provinceSlug: prov.slug,
      query: query.trim() || undefined,
      language: lang,
    });
  };

  const buildCardHref = (card: GearResolvedCard): string => {
    if (card.route_mode === "direct_beacon" || card.merchant === "amazon") {
      return card.affiliate_url;
    }
    const qs = new URLSearchParams({
      src: placement,
      dest: activeProvince?.iata || countryCode,
      region: regionSlug || card.region_slug,
      prov: provinceSlug || "",
      lang,
    });
    if (card.isDynamicFallback) {
      qs.set("merchant", card.dynamicMerchant || "klook");
      qs.set("q", card.dynamicQuery || activeProvince?.nameEn || "Thailand");
      return `/go/gear/dyn?${qs.toString()}`;
    }
    return `/go/gear/${encodeURIComponent(card.slug)}?${qs.toString()}`;
  };

  const handleCardClick = (card: GearResolvedCard, href: string) => {
    trackGearAffiliateClick({
      merchant: card.merchant,
      category: card.category,
      productSlug: card.slug,
      placement,
      contextDest: activeProvince?.iata || countryCode,
      regionSlug: regionSlug || card.region_slug,
      provinceSlug: provinceSlug || undefined,
      isDynamicFallback: card.isDynamicFallback,
      language: lang,
      priceThb: card.merchant === "amazon" ? null : card.price_hint_thb,
    });

    if (card.route_mode === "direct_beacon" || card.merchant === "amazon") {
      try {
        const body = JSON.stringify({
          productSlug: card.slug,
          merchant: card.merchant,
          category: card.category,
          placement,
          contextDest: activeProvince?.iata || countryCode,
          regionSlug: regionSlug || card.region_slug,
          provinceSlug: provinceSlug || "",
          lang,
          targetUrl: href,
          isDynamicFallback: false,
        });
        if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
          navigator.sendBeacon(
            "/api/gear/click",
            new Blob([body], { type: "application/json" })
          );
        } else {
          fetch("/api/gear/click", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body,
            keepalive: true,
          }).catch(() => {});
        }
      } catch {
        // Ignore telemetry error
      }
    }
  };

  const sectionHeading = activeProvince
    ? isTh
      ? `แพ็กเกจท่องเที่ยวและบริการเสริม: ${activeProvince.nameTh} (${activeProvince.regionNameTh})`
      : `Travel Packages & Essentials: ${activeProvince.nameEn} (${activeProvince.regionNameEn})`
    : isTh
      ? "แพ็กเกจท่องเที่ยวและบริการเสริมแยกตามภูมิภาค / จังหวัด"
      : "Travel Packages & Essentials by Region";

  const contextPillText = activeProvince
    ? isTh
      ? `คัดเฉพาะ: ${activeProvince.nameTh} (${activeProvince.iata})`
      : `Matched: ${activeProvince.nameEn} (${activeProvince.iata})`
    : isTh
      ? "ปรับตามภูมิภาคอัตโนมัติ"
      : "Region Auto-Match";

  return (
    <section className="ta-gear-section" aria-labelledby="ta-gear-heading">
      {/* Row 1: Branded Icon + Full-Width Title + Country Tabs */}
      <div className="ta-gear-header" style={{ alignItems: "center" }}>
        <div style={{ minWidth: 0, flex: "1 1 340px", display: "flex", alignItems: "center", gap: 12 }}>
          <span className="ta-gear-brand-box" aria-hidden="true">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#0A192F"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="6" y="7" width="12" height="13" rx="2" />
              <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
              <path d="M10 12h4" stroke="#059669" strokeWidth="2.2" />
            </svg>
          </span>
          <h2
            id="ta-gear-heading"
            style={{
              margin: 0,
              fontSize: "1.08rem",
              fontWeight: 800,
              color: "#0A192F",
              lineHeight: 1.3,
            }}
          >
            {sectionHeading}
          </h2>
        </div>

        {/* Country Switcher */}
        <div className="ta-gear-country-tabs">
          {COUNTRY_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`ta-gear-country-btn${countryCode === tab.id ? " active" : ""}`}
              onClick={() => handleSelectCountry(tab.id)}
            >
              {tab.id === "OTHER" && (
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
              )}
              <span>{isTh ? tab.th : tab.en}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Row 2: Option 2 Compact Filter Bar (Search + Region Select + Category Select) */}
      <div className="ta-gear-filter-bar">
        <div className="ta-gear-search-wrap">
          <span className="ta-gear-search-ico" aria-hidden="true">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#0A192F"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" stroke="#36CE66" />
            </svg>
          </span>
          <input
            type="text"
            className="ta-gear-search-input"
            value={query}
            placeholder={
              isTh
                ? "พิมพ์ชื่อจังหวัด/เมือง (เช่น น่าน, ตรัง, โตเกียว)..."
                : "Search province or city (e.g. Phuket, Nan, Tokyo)..."
            }
            onFocus={() => setDropdownOpen(true)}
            onBlur={() => setTimeout(() => setDropdownOpen(false), 180)}
            onChange={(e) => {
              setQuery(e.target.value);
              setDropdownOpen(true);
            }}
            aria-label={isTh ? "ค้นหาจังหวัดหรือเมือง" : "Search province or city"}
          />

          {dropdownOpen && (
            <div className="ta-gear-dropdown">
              {dropdownMatches.length === 0 ? (
                <div style={{ padding: "10px 12px", fontSize: "0.78rem", color: "#64748B" }}>
                  {isTh
                    ? `ไม่พบ "${query}" ในรายการ — เลือกจังหวัดใกล้เคียงจากแถบด้านล่างได้`
                    : `No exact match for "${query}"`}
                </div>
              ) : (
                dropdownMatches.map((p) => {
                  const hasCurated = products.some(
                    (prod) =>
                      prod.is_active &&
                      ((prod.province_slugs || []).includes(p.slug) ||
                        (prod.airport_codes || []).includes(p.iata))
                  );
                  return (
                    <button
                      key={p.slug}
                      type="button"
                      className="ta-gear-dropdown-item"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectProvince(p);
                      }}
                    >
                      <div>
                        <strong style={{ color: "#0A192F" }}>
                          {isTh ? p.nameTh : p.nameEn}
                        </strong>
                        <span style={{ color: "#64748B", marginLeft: 6 }}>
                          • {isTh ? p.regionNameTh : p.regionNameEn}
                        </span>
                      </div>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                        <span
                          style={{
                            padding: "2px 6px",
                            borderRadius: 6,
                            background: "#E2E8F0",
                            color: "#334155",
                            fontWeight: 700,
                            fontSize: "0.7rem",
                          }}
                        >
                          {p.iata}
                        </span>
                        <span
                          style={{
                            padding: "2px 6px",
                            borderRadius: 6,
                            fontWeight: 700,
                            fontSize: "0.7rem",
                            background: hasCurated ? "#ECFDF5" : "#FFF7ED",
                            color: hasCurated ? "#047857" : "#C2410C",
                          }}
                        >
                          {hasCurated ? (isTh ? "มีดีลตรง" : "Curated") : "Auto"}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {countryCode === "TH" && (
          <select
            value={regionSlug}
            onChange={(e) => handleSelectRegion(e.target.value)}
            aria-label={isTh ? "เลือกภูมิภาค" : "Select region"}
            className="ta-gear-select"
          >
            <option value="ALL">{isTh ? "ภูมิภาค: ทุกภูมิภาค" : "Region: All Regions"}</option>
            {thRegions.map((r) => (
              <option key={r.slug} value={r.slug}>
                {isTh ? `ภูมิภาค: ${r.nameTh}` : `Region: ${r.nameEn}`}
              </option>
            ))}
          </select>
        )}

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as GearCategory | "all")}
          aria-label={isTh ? "กรองหมวดหมู่บริการ" : "Filter service category"}
          className="ta-gear-select"
        >
          <option value="all">{isTh ? "หมวด: ทุกหมวดบริการ" : "Category: All"}</option>
          <option value="klook">{isTh ? "ทัวร์ & กิจกรรม (Klook)" : "Tours & Passes (Klook)"}</option>
          <option value="transfer">{isTh ? "รถรับส่ง / เรือ (12Go)" : "Transfers & Ferries (12Go)"}</option>
          <option value="esim">{isTh ? "ซิม / eSIM (Airalo)" : "SIM / eSIM (Airalo)"}</option>
          <option value="insurance">{isTh ? "ประกันเดินทาง (EKTA)" : "Travel Insurance (EKTA)"}</option>
          <option value="gear">{isTh ? "อุปกรณ์เดินทาง & เลานจ์" : "Travel Gear & Lounges"}</option>
        </select>
      </div>

      {/* Row 3: Province Quick Chips */}
      <div className="ta-gear-chip-row" style={{ marginBottom: 14 }}>
        <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#64748B" }}>
          {isTh ? "จังหวัด/เมือง:" : "City:"}
        </span>
        {visibleProvinces.map((p) => {
          const active = provinceSlug === p.slug;
          return (
            <button
              key={p.slug}
              type="button"
              className={`ta-gear-chip${active ? " prov-active" : ""}`}
              onClick={() => handleSelectProvince(p)}
            >
              {active && (
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: "#36CE66",
                  }}
                />
              )}
              <span>{isTh ? p.nameTh : p.nameEn}</span>
            </button>
          );
        })}
      </div>

      {/* 4-Column Cards Grid */}
      {resolvedCards.length === 0 ? (
        <div
          style={{
            border: "1px dashed #CBD5E1",
            borderRadius: 12,
            padding: 20,
            textAlign: "center",
            fontSize: "0.82rem",
            color: "#64748B",
          }}
        >
          {isTh
            ? "ไม่พบรายการในหมวดหมู่นี้ ลองเลือก 'ทุกหมวดบริการ'"
            : "No items in this category. Try selecting 'All Categories'."}
        </div>
      ) : (
        <div className="ta-gear-grid">
          {resolvedCards.map((card) => {
            const title = isTh ? card.title_th : card.title_en || card.title_th;
            const rawSubtitle = isTh ? card.subtitle_th : card.subtitle_en || card.subtitle_th;
            const subtitle =
              card.slug === "klook-japan-shinkansen-usj"
                ? rawSubtitle
                    .replace(/\s*NRT\/KIX\s*/g, " ")
                    .replace(/\bat Narita\/Kansai airports/gi, "for airport express trains")
                    .replace(/\s{2,}/g, " ")
                    .trim()
                : rawSubtitle;
            const badge = isTh ? card.badge_th : card.badge_en || card.badge_th;
            const rawCta = isTh ? card.cta_th : card.cta_en || card.cta_th;
            const cta =
              card.slug === "klook-japan-shinkansen-usj"
                ? rawCta
                    .replace(/\s*Klook\s*/gi, " ")
                    .replace(/Explore on\s*↗/i, "View Packages ↗")
                    .replace(/\s{2,}/g, " ")
                    .trim()
                : rawCta;
            const matchLabel = isTh ? card.matchLabelTh : card.matchLabelEn;
            const href = buildCardHref(card);
            const showPrice =
              card.merchant !== "amazon" &&
              typeof card.price_hint_thb === "number" &&
              card.price_hint_thb > 0;

            return (
              <article
                key={card.slug}
                className={`ta-gear-card${card.isDynamicFallback ? " is-fallback" : ""}`}
              >
                <div>
                  <div className="ta-gear-img-wrap">
                    <img
                      src={card.image_url || "/images/gear/klook-thailand.jpg"}
                      alt={title}
                      loading="lazy"
                      className="ta-gear-img"
                    />
                    {badge && (
                      <span
                        style={{
                          position: "absolute",
                          bottom: 8,
                          right: 8,
                          padding: "2px 8px",
                          borderRadius: 6,
                          fontSize: "0.7rem",
                          fontWeight: 700,
                          background: card.isDynamicFallback
                            ? "rgba(255, 247, 237, 0.95)"
                            : "rgba(10, 25, 47, 0.78)",
                          color: card.isDynamicFallback ? "#C2410C" : "#FFFFFF",
                        }}
                      >
                        {badge}
                      </span>
                    )}
                  </div>

                  <div style={{ padding: "12px 13px 8px" }}>
                    <div
                      style={{
                        fontSize: "0.71rem",
                        fontWeight: 700,
                        color: card.isDynamicFallback ? "#C2410C" : "#059669",
                        marginBottom: 4,
                      }}
                    >
                      {matchLabel}
                    </div>
                    <h3
                      style={{
                        margin: "0 0 5px",
                        fontSize: "0.86rem",
                        fontWeight: 800,
                        color: "#0A192F",
                        lineHeight: 1.38,
                      }}
                    >
                      {title}
                    </h3>
                    <p
                      style={{
                        margin: 0,
                        fontSize: "0.76rem",
                        color: "#64748B",
                        lineHeight: 1.48,
                      }}
                    >
                      {subtitle}
                    </p>
                  </div>
                </div>

                <div
                  style={{
                    padding: "9px 13px 13px",
                    borderTop: "1px solid #E2E8F0",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "flex-end",
                      alignItems: "center",
                      fontSize: "0.75rem",
                    }}
                  >
                    <span style={{ fontWeight: 800, color: showPrice ? "#059669" : "#64748B" }}>
                      {showPrice
                        ? isTh
                          ? `เริ่มต้น ~${formatPrice(card.price_hint_thb, currency, lang, rates)}`
                          : `From ~${formatPrice(card.price_hint_thb, currency, lang, rates)}`
                        : isTh
                          ? "เช็กราคาล่าสุด"
                          : "Check live price"}
                    </span>
                  </div>

                  <a
                    href={href}
                    target="_blank"
                    rel="sponsored nofollow noopener noreferrer"
                    className="ta-gear-cta"
                    onClick={() => handleCardClick(card, href)}
                  >
                    {cta}
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Subtle Affiliate Compliance Footer */}
      <div
        style={{
          marginTop: 14,
          paddingTop: 10,
          borderTop: "1px solid #E2E8F0",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          fontSize: "0.74rem",
          color: "#64748B",
        }}
      >
        <span>
          {isTh
            ? "ลิงก์พันธมิตร (Affiliate): FareTarget อาจได้รับค่าคอมมิชชันเมื่อจองผ่านพาร์ทเนอร์โดยไม่เพิ่มราคาของคุณ"
            : "Affiliate disclosure: FareTarget may earn a commission from partner bookings at no extra cost to you."}
        </span>
        <Link
          href="/affiliate-disclosure"
          style={{ color: "#0284C7", fontWeight: 700, textDecoration: "none" }}
        >
          {isTh ? "รายละเอียด Affiliate Disclosure →" : "Affiliate Disclosure →"}
        </Link>
      </div>
    </section>
  );
}
