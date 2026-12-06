import React from "react";
import { ImageResponse } from "next/og";

export interface OgDealCardData {
  ratio?: "1.91:1" | "1:1";
  originCode: string;
  destCode: string;
  origCity: string;
  destCity: string;
  origAirport: string;
  destAirport: string;
  dateStr: string;
  depDateShort: string;
  retDateShort: string;
  tripType: string;
  isRoundTrip: boolean;
  paxLabel: string;
  outDepTime: string;
  outDuration: string;
  retDepTime: string;
  retDuration: string;
  airline: string;
  outboundAirline: string;
  returnAirline: string;
  hasMixedAirlines: boolean;
  stops: string;
  price: string;
  heroFontSize: number;
  chipFontSize: number;
  airlineFontSize: number;
  priceFontSize: number;
}

type FontWeightNum = 400 | 600 | 800;

interface LoadedFont {
  name: string;
  data: ArrayBuffer;
  weight: FontWeightNum;
  style: "normal";
}

const g = globalThis as unknown as {
  __taOgFontsPromise?: Promise<LoadedFont[]>;
};

async function fetchInterFont(url: string): Promise<ArrayBuffer | null> {
  try {
    const resp = await fetch(url, {
      signal: AbortSignal.timeout(1200),
    });
    if (!resp.ok) return null;
    return await resp.arrayBuffer();
  } catch {
    return null;
  }
}

async function getOgFonts(): Promise<LoadedFont[]> {
  if (!g.__taOgFontsPromise) {
    g.__taOgFontsPromise = (async () => {
      const [f400, f600, f800] = await Promise.all([
        fetchInterFont(
          "https://fonts.gstatic.com/s/inter/v20/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuLyfMZg.ttf"
        ),
        fetchInterFont(
          "https://fonts.gstatic.com/s/inter/v20/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuGKYMZg.ttf"
        ),
        fetchInterFont(
          "https://fonts.gstatic.com/s/inter/v20/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuDyYMZg.ttf"
        ),
      ]);
      const out: LoadedFont[] = [];
      if (f400) out.push({ name: "Inter", data: f400, weight: 400, style: "normal" });
      if (f600) out.push({ name: "Inter", data: f600, weight: 600, style: "normal" });
      if (f800) out.push({ name: "Inter", data: f800, weight: 800, style: "normal" });
      return out;
    })();
  }
  const fonts = await g.__taOgFontsPromise;
  if (fonts.length === 0) {
    // Allow retry on subsequent invocation if cold-start fetch failed transiently
    g.__taOgFontsPromise = undefined;
  }
  return fonts;
}

export async function renderOgPngResponse(d: OgDealCardData): Promise<ImageResponse> {
  const fonts = await getOgFonts();
  const fontFamily = fonts.length > 0 ? "Inter, sans-serif" : "sans-serif";

  if (d.ratio === "1:1") {
    const sqHeroFont = Math.min(70, Math.max(46, d.heroFontSize + 4));
    const sqPriceFont = d.price.length > 12 ? 60 : 70;

    return new ImageResponse(
      (
        <div
          style={{
            width: "1080px",
            height: "1080px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px",
            position: "relative",
            overflow: "hidden",
            background: "linear-gradient(135deg, #0A192F 0%, #1E1B4B 52%, #0F172A 100%)",
            fontFamily,
            color: "#FFFFFF",
          }}
        >
          {/* Background Auras */}
          <svg
            width="1080"
            height="1080"
            viewBox="0 0 1080 1080"
            style={{ position: "absolute", top: 0, left: 0 }}
          >
            <defs>
              <radialGradient id="sqAura1" cx="15%" cy="16%" r="48%">
                <stop offset="0%" stopColor="#8A2BE2" stopOpacity="0.62" />
                <stop offset="100%" stopColor="#8A2BE2" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="sqAura2" cx="90%" cy="16%" r="48%">
                <stop offset="0%" stopColor="#FF7043" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#FF7043" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="sqAura3" cx="20%" cy="88%" r="48%">
                <stop offset="0%" stopColor="#065F46" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#065F46" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="1080" height="1080" fill="url(#sqAura1)" />
            <rect width="1080" height="1080" fill="url(#sqAura2)" />
            <rect width="1080" height="1080" fill="url(#sqAura3)" />
          </svg>

          {/* Top Bar */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              position: "relative",
            }}
          >
            <div style={{ display: "flex", alignItems: "center" }}>
              <svg width="58" height="58" viewBox="0 0 56 56" style={{ marginRight: "16px" }}>
                <circle
                  cx="28"
                  cy="28"
                  r="26"
                  fill="rgba(255,255,255,0.12)"
                  stroke="#36CE66"
                  strokeWidth="3"
                />
                <path
                  d="M14 42C17 39 19.5 36 23 32.5"
                  stroke="#36CE66"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeDasharray="3.4 3.4"
                />
                <g transform="translate(1 0) scale(1.4) rotate(45 20 20)">
                  <path
                    d="M20 9.5C21.2 9.5 21.8 11 21.8 13V17.4L29 21.8C29.4 22.1 29.5 22.8 29.1 23.2C28.8 23.5 28.4 23.5 28 23.4L21.8 21.3V26L24.4 27.8V29.3L20 28.2L15.6 29.3V27.8L18.2 26V21.3L12 23.4C11.6 23.5 11.2 23.5 10.9 23.2C10.5 22.8 10.6 22.1 11 21.8L18.2 17.4V13C18.2 11 18.8 9.5 20 9.5Z"
                    fill="#FFFFFF"
                  />
                </g>
              </svg>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  fontSize: "32px",
                  letterSpacing: "5px",
                }}
              >
                <span style={{ fontWeight: 400, color: "#FFFFFF" }}>FARE</span>
                <span style={{ fontWeight: 800, color: "#36CE66" }}>TARGET</span>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              {d.isRoundTrip && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: "12px 22px",
                    borderRadius: "999px",
                    background: "rgba(255,255,255,0.12)",
                    border: "2px solid rgba(255,255,255,0.28)",
                    fontSize: "21px",
                    fontWeight: 600,
                    color: "#F1F5F9",
                  }}
                >
                  Round-trip
                </div>
              )}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "12px 24px",
                  borderRadius: "999px",
                  background: "rgba(54,206,102,0.18)",
                  border: "2px solid #36CE66",
                  fontSize: "21px",
                  fontWeight: 700,
                  color: "#D1FAE5",
                }}
              >
                {d.stops}
              </div>
            </div>
          </div>

          {/* Hero Route Headline */}
          <div style={{ display: "flex", flexDirection: "column", position: "relative" }}>
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap" }}>
              <span
                style={{
                  fontSize: `${sqHeroFont}px`,
                  fontWeight: 800,
                  lineHeight: 1.08,
                  color: "#FFFFFF",
                }}
              >
                {d.origCity}
              </span>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: "56px",
                  height: "56px",
                  borderRadius: "999px",
                  background: "rgba(54,206,102,0.2)",
                  border: "2.5px solid #36CE66",
                  marginLeft: "20px",
                  marginRight: "20px",
                }}
              >
                {d.isRoundTrip ? (
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                    <path d="M4 9H20M15 5L20 9L15 13" stroke="#36CE66" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M20 15H4M9 11L4 15L9 19" stroke="#36CE66" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                    <path d="M4 12H19M13 6L19 12L13 18" stroke="#36CE66" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </div>
              <span
                style={{
                  fontSize: `${sqHeroFont}px`,
                  fontWeight: 800,
                  lineHeight: 1.08,
                  color: "#FFFFFF",
                }}
              >
                {d.destCity}
              </span>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                marginTop: "16px",
                fontSize: "24px",
                fontWeight: 600,
                color: "#CBD5E1",
              }}
            >
              <span style={{ fontWeight: 800, color: "#6EE7B7" }}>{d.originCode}</span>
              <span>{d.origAirport}</span>
              <span style={{ color: "#36CE66", fontWeight: 800 }}>→</span>
              <span style={{ fontWeight: 800, color: "#6EE7B7" }}>{d.destCode}</span>
              <span>{d.destAirport}</span>
            </div>
          </div>

          {/* Option 1: Full-Width Stacked Leg Cards */}
          <div style={{ display: "flex", flexDirection: "column", gap: "22px", position: "relative" }}>
            {/* Outbound Card */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                padding: "28px 32px",
                borderRadius: "22px",
                background: "rgba(255,255,255,0.09)",
                border: "2px solid rgba(54,206,102,0.52)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    padding: "6px 16px",
                    borderRadius: "999px",
                    background: "rgba(54,206,102,0.18)",
                    border: "1px solid rgba(54,206,102,0.45)",
                    fontSize: "22px",
                    fontWeight: 800,
                    color: "#86EFAC",
                  }}
                >
                  <span>OUT</span>
                  <span style={{ opacity: 0.6 }}>•</span>
                  <span style={{ color: "#FFFFFF" }}>{d.depDateShort}</span>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "6px 16px",
                    borderRadius: "999px",
                    background: "rgba(255,255,255,0.1)",
                    border: "1px solid rgba(255,255,255,0.22)",
                    fontSize: "21px",
                    fontWeight: 800,
                    color: "#E2E8F0",
                  }}
                >
                  <span>{d.originCode}</span>
                  <span style={{ color: "#36CE66" }}>→</span>
                  <span>{d.destCode}</span>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "16px", marginTop: "18px" }}>
                <span style={{ fontSize: "44px", fontWeight: 800, color: "#FFFFFF" }}>
                  {d.outDepTime ? `Dep ${d.outDepTime}` : d.dateStr}
                </span>
                {d.outDuration && (
                  <span style={{ fontSize: "30px", color: "rgba(255,255,255,0.38)" }}>•</span>
                )}
                {d.outDuration && (
                  <span style={{ fontSize: "32px", fontWeight: 800, color: "#36CE66" }}>
                    {d.outDuration}
                  </span>
                )}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginTop: "10px", fontSize: "24px", fontWeight: 600, color: "#CBD5E1" }}>
                <span>{d.outboundAirline || d.airline}</span>
                <span style={{ color: "rgba(255,255,255,0.35)" }}>•</span>
                <span style={{ color: "#A7F3D0" }}>{d.stops}</span>
              </div>
            </div>

            {/* Return Card (for Round-trip) */}
            {d.isRoundTrip && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  padding: "28px 32px",
                  borderRadius: "22px",
                  background: "rgba(255,255,255,0.09)",
                  border: "2px solid rgba(196,181,253,0.48)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      padding: "6px 16px",
                      borderRadius: "999px",
                      background: "rgba(196,181,253,0.18)",
                      border: "1px solid rgba(196,181,253,0.45)",
                      fontSize: "22px",
                      fontWeight: 800,
                      color: "#DDD6FE",
                    }}
                  >
                    <span>RET</span>
                    <span style={{ opacity: 0.6 }}>•</span>
                    <span style={{ color: "#FFFFFF" }}>{d.retDateShort}</span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      padding: "6px 16px",
                      borderRadius: "999px",
                      background: "rgba(255,255,255,0.1)",
                      border: "1px solid rgba(255,255,255,0.22)",
                      fontSize: "21px",
                      fontWeight: 800,
                      color: "#E2E8F0",
                    }}
                  >
                    <span>{d.destCode}</span>
                    <span style={{ color: "#DDD6FE" }}>→</span>
                    <span>{d.originCode}</span>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "16px", marginTop: "18px" }}>
                  <span style={{ fontSize: "44px", fontWeight: 800, color: "#FFFFFF" }}>
                    {d.retDepTime ? `Dep ${d.retDepTime}` : "Return"}
                  </span>
                  {d.retDuration && (
                    <span style={{ fontSize: "30px", color: "rgba(255,255,255,0.38)" }}>•</span>
                  )}
                  {d.retDuration && (
                    <span style={{ fontSize: "32px", fontWeight: 800, color: "#FCD34D" }}>
                      {d.retDuration}
                    </span>
                  )}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "12px", marginTop: "10px", fontSize: "24px", fontWeight: 600, color: "#CBD5E1" }}>
                  <span>{d.returnAirline || d.airline}</span>
                  <span style={{ color: "rgba(255,255,255,0.35)" }}>•</span>
                  <span style={{ color: "#DDD6FE" }}>{d.stops}</span>
                </div>
              </div>
            )}
          </div>

          {/* Dashed Divider */}
          <div
            style={{
              display: "flex",
              width: "100%",
              borderBottom: "2px dashed rgba(255,255,255,0.22)",
              position: "relative",
            }}
          />

          {/* Bottom Price & Passengers Row */}
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "space-between",
              position: "relative",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: "22px",
                  fontWeight: 700,
                  letterSpacing: "1.4px",
                  color: "#94A3B8",
                }}
              >
                {d.isRoundTrip ? "PASSENGERS" : "AIRLINE"}
              </span>
              <span
                style={{
                  fontSize: "34px",
                  fontWeight: 800,
                  color: "#FFFFFF",
                  marginTop: "6px",
                }}
              >
                {d.isRoundTrip ? d.paxLabel : d.airline}
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <span
                style={{
                  fontSize: "21px",
                  fontWeight: 700,
                  letterSpacing: "1px",
                  color: "#A7F3D0",
                }}
              >
                {d.isRoundTrip ? "EST. ROUND-TRIP / ADULT" : "ESTIMATED FARE / ADULT"}
              </span>
              <span
                style={{
                  fontSize: `${sqPriceFont}px`,
                  fontWeight: 800,
                  color: "#36CE66",
                  lineHeight: 1.05,
                  marginTop: "6px",
                }}
              >
                {d.price}
              </span>
            </div>
          </div>
        </div>
      ),
      {
        width: 1080,
        height: 1080,
        fonts: fonts.length > 0 ? fonts : undefined,
        headers: {
          "Cache-Control": "public, max-age=86400",
        },
      }
    );
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "50px 64px 48px 64px",
          background: "linear-gradient(135deg, #0A192F 0%, #1E1B4B 52%, #0F172A 100%)",
          color: "#FFFFFF",
          fontFamily,
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Subtle Aura Glows matching SVG OG Card */}
        <svg
          width="1200"
          height="630"
          viewBox="0 0 1200 630"
          style={{ position: "absolute", top: 0, left: 0 }}
        >
          <defs>
            <radialGradient id="aura1" cx="15%" cy="18%" r="45%">
              <stop offset="0%" stopColor="#8A2BE2" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#8A2BE2" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="aura2" cx="88%" cy="20%" r="45%">
              <stop offset="0%" stopColor="#FF7043" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#FF7043" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="aura3" cx="18%" cy="88%" r="45%">
              <stop offset="0%" stopColor="#065F46" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#065F46" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1200" height="630" fill="url(#aura1)" />
          <rect width="1200" height="630" fill="url(#aura2)" />
          <rect width="1200" height="630" fill="url(#aura3)" />
        </svg>

        {/* Top Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            position: "relative",
          }}
        >
          <div style={{ display: "flex", alignItems: "center" }}>
            <svg width="56" height="56" viewBox="0 0 56 56" style={{ marginRight: "16px" }}>
              <circle
                cx="28"
                cy="28"
                r="26"
                fill="rgba(255,255,255,0.12)"
                stroke="#36CE66"
                strokeWidth="3"
              />
              <path
                d="M14 42C17 39 19.5 36 23 32.5"
                stroke="#36CE66"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeDasharray="3.4 3.4"
              />
              <g transform="translate(1 0) scale(1.4) rotate(45 20 20)">
                <path
                  d="M20 9.5C21.2 9.5 21.8 11 21.8 13V17.4L29 21.8C29.4 22.1 29.5 22.8 29.1 23.2C28.8 23.5 28.4 23.5 28 23.4L21.8 21.3V26L24.4 27.8V29.3L20 28.2L15.6 29.3V27.8L18.2 26V21.3L12 23.4C11.6 23.5 11.2 23.5 10.9 23.2C10.5 22.8 10.6 22.1 11 21.8L18.2 17.4V13C18.2 11 18.8 9.5 20 9.5Z"
                  fill="#FFFFFF"
                />
              </g>
            </svg>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                fontSize: "30px",
                letterSpacing: "6px",
              }}
            >
              <span style={{ fontWeight: 400, color: "#FFFFFF" }}>FARE</span>
              <span style={{ fontWeight: 800, color: "#36CE66" }}>TARGET</span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            {d.isRoundTrip && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "12px 22px",
                  borderRadius: "999px",
                  background: "rgba(255,255,255,0.12)",
                  border: "2px solid rgba(255,255,255,0.28)",
                  fontSize: "20px",
                  fontWeight: 600,
                  color: "#F1F5F9",
                }}
              >
                Round-trip
              </div>
            )}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "12px 26px",
                borderRadius: "999px",
                background: "rgba(54,206,102,0.18)",
                border: "2px solid #36CE66",
                fontSize: "21px",
                fontWeight: 600,
                color: "#D1FAE5",
              }}
            >
              {d.stops}
            </div>
          </div>
        </div>

        {/* Hero Section (One-Way: Option 1B Timeline | Round-Trip: Option 2A 2-Column Legs) */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            position: "relative",
          }}
        >
          <div style={{ display: "flex", alignItems: "center" }}>
            <span
              style={{
                fontSize: `${d.heroFontSize}px`,
                fontWeight: 800,
                lineHeight: 1.08,
                color: "#FFFFFF",
              }}
            >
              {d.origCity}
            </span>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: "52px",
                height: "52px",
                borderRadius: "999px",
                background: "rgba(54,206,102,0.2)",
                border: "2.5px solid #36CE66",
                marginLeft: "20px",
                marginRight: "20px",
              }}
            >
              {d.isRoundTrip ? (
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M4 9H20M15 5L20 9L15 13"
                    stroke="#36CE66"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M20 15H4M9 11L4 15L9 19"
                    stroke="#36CE66"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M4 12H19M13 6L19 12L13 18"
                    stroke="#36CE66"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </div>

            <span
              style={{
                fontSize: `${d.heroFontSize}px`,
                fontWeight: 800,
                lineHeight: 1.08,
                color: "#FFFFFF",
              }}
            >
              {d.destCity}
            </span>
          </div>

          {d.isRoundTrip ? (
            /* Round-Trip Option A (Refined): Official Airports Subtitle + 2-Column Leg Cards with Full Dates & Airlines */
            <div style={{ display: "flex", flexDirection: "column", marginTop: "14px", width: "100%" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "22px", fontWeight: 600, color: "#E2E8F0" }}>
                <span style={{ fontWeight: 800, color: "#6EE7B7" }}>{d.originCode}</span>
                <span>{d.origAirport}</span>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" style={{ marginLeft: "4px", marginRight: "4px" }}>
                  <path
                    d="M4 9H20M15 5L20 9L15 13"
                    stroke="#36CE66"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M20 15H4M9 11L4 15L9 19"
                    stroke="#36CE66"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span style={{ fontWeight: 800, color: "#6EE7B7" }}>{d.destCode}</span>
                <span>{d.destAirport}</span>
              </div>

              <div style={{ display: "flex", gap: "20px", marginTop: "18px", width: "100%" }}>
                {/* Outbound Leg Card */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    flex: 1,
                    padding: "16px 24px",
                    borderRadius: "16px",
                    background: "rgba(255,255,255,0.1)",
                    border: "1.5px solid rgba(54,206,102,0.52)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      fontSize: "19px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ fontWeight: 800, color: "#36CE66" }}>OUT</span>
                      <span style={{ color: "rgba(255,255,255,0.4)" }}>•</span>
                      <span style={{ fontWeight: 700, color: "#E2E8F0" }}>{d.depDateShort}</span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "4px 12px",
                        borderRadius: "999px",
                        background: "rgba(54,206,102,0.16)",
                        border: "1px solid rgba(54,206,102,0.45)",
                        fontSize: "17px",
                        fontWeight: 800,
                        color: "#6EE7B7",
                      }}
                    >
                      <span>{d.originCode}</span>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M4 12H19M13 6L19 12L13 18"
                          stroke="#36CE66"
                          strokeWidth="2.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span>{d.destCode}</span>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      marginTop: "10px",
                      fontSize: "28px",
                      fontWeight: 800,
                    }}
                  >
                    <span style={{ color: "#FFFFFF" }}>
                      {d.outDepTime ? `Dep ${d.outDepTime}` : "Outbound"}
                    </span>
                    {d.outDuration && (
                      <span style={{ color: "rgba(255,255,255,0.35)", fontSize: "24px" }}>•</span>
                    )}
                    {d.outDuration && (
                      <span style={{ color: "#36CE66", fontSize: "26px" }}>{d.outDuration}</span>
                    )}
                  </div>

                  {d.outboundAirline && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        marginTop: "8px",
                        fontSize: "19px",
                        fontWeight: 600,
                        color: "#E2E8F0",
                      }}
                    >
                      {d.outboundAirline}
                    </div>
                  )}
                </div>

                {/* Return Leg Card */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    flex: 1,
                    padding: "16px 24px",
                    borderRadius: "16px",
                    background: "rgba(255,255,255,0.1)",
                    border: "1.5px solid rgba(196,181,253,0.48)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      fontSize: "19px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <span style={{ fontWeight: 800, color: "#DDD6FE" }}>RET</span>
                      <span style={{ color: "rgba(255,255,255,0.4)" }}>•</span>
                      <span style={{ fontWeight: 700, color: "#E2E8F0" }}>{d.retDateShort}</span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "4px 12px",
                        borderRadius: "999px",
                        background: "rgba(196,181,253,0.16)",
                        border: "1px solid rgba(196,181,253,0.45)",
                        fontSize: "17px",
                        fontWeight: 800,
                        color: "#E9D5FF",
                      }}
                    >
                      <span>{d.destCode}</span>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                        <path
                          d="M4 12H19M13 6L19 12L13 18"
                          stroke="#DDD6FE"
                          strokeWidth="2.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span>{d.originCode}</span>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      marginTop: "10px",
                      fontSize: "28px",
                      fontWeight: 800,
                    }}
                  >
                    <span style={{ color: "#FFFFFF" }}>
                      {d.retDepTime ? `Dep ${d.retDepTime}` : "Return"}
                    </span>
                    {d.retDuration && (
                      <span style={{ color: "rgba(255,255,255,0.35)", fontSize: "24px" }}>•</span>
                    )}
                    {d.retDuration && (
                      <span style={{ color: "#FCD34D", fontSize: "26px" }}>{d.retDuration}</span>
                    )}
                  </div>

                  {d.returnAirline && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        marginTop: "8px",
                        fontSize: "19px",
                        fontWeight: 600,
                        color: "#E2E8F0",
                      }}
                    >
                      {d.returnAirline}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* One-Way Option A: Timeline Strip with Official Origin & Destination Airport Names */
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "24px",
                marginTop: "24px",
                padding: "20px 28px",
                borderRadius: "16px",
                background: "rgba(255,255,255,0.1)",
                border: "1.5px solid rgba(255,255,255,0.2)",
                width: "100%",
              }}
            >
              {/* Left: Date + Dep Time + Origin Code + Official Origin Airport */}
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: "20px", fontWeight: 600, color: "#CBD5E1" }}>
                  {d.dateStr} • One-way
                </span>
                <div style={{ display: "flex", alignItems: "baseline", gap: "12px", marginTop: "6px" }}>
                  {d.outDepTime && (
                    <span style={{ fontSize: "36px", fontWeight: 800, color: "#FFFFFF", lineHeight: 1.05 }}>
                      {d.outDepTime}
                    </span>
                  )}
                  <span style={{ fontSize: "26px", fontWeight: 800, color: "#6EE7B7" }}>
                    {d.originCode}
                  </span>
                </div>
                <span style={{ fontSize: "20px", fontWeight: 600, color: "#E2E8F0", marginTop: "4px" }}>
                  {d.origAirport}
                </span>
              </div>

              {/* Center: Duration + Dashed Flight Line + Plane Icon */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  flex: 1,
                  paddingLeft: "16px",
                  paddingRight: "16px",
                }}
              >
                <span style={{ fontSize: "24px", fontWeight: 800, color: "#36CE66" }}>
                  {d.outDuration || d.stops}
                </span>
                <div style={{ display: "flex", alignItems: "center", width: "100%", marginTop: "10px", gap: "10px" }}>
                  <div style={{ flex: 1, borderTop: "2px dashed rgba(255,255,255,0.38)" }} />
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <g transform="rotate(90 12 12)">
                      <path
                        d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"
                        fill="#36CE66"
                      />
                    </g>
                  </svg>
                  <div style={{ flex: 1, borderTop: "2px dashed rgba(255,255,255,0.38)" }} />
                </div>
              </div>

              {/* Right: Pax + Dest Code + Official Dest Airport */}
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                <span style={{ fontSize: "20px", fontWeight: 600, color: "#CBD5E1" }}>
                  {d.paxLabel}
                </span>
                <span style={{ fontSize: "34px", fontWeight: 800, color: "#6EE7B7", lineHeight: 1.05, marginTop: "6px" }}>
                  {d.destCode}
                </span>
                <span style={{ fontSize: "20px", fontWeight: 600, color: "#E2E8F0", marginTop: "4px" }}>
                  {d.destAirport}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Row */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            borderTop: "2px dashed rgba(255,255,255,0.2)",
            paddingTop: "20px",
            position: "relative",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span
              style={{
                fontSize: "20px",
                fontWeight: 600,
                letterSpacing: "1.2px",
                color: "#94A3B8",
              }}
            >
              {d.isRoundTrip ? "PASSENGERS" : "AIRLINE"}
            </span>
            <span
              style={{
                fontSize: d.isRoundTrip ? "28px" : `${d.airlineFontSize}px`,
                fontWeight: 800,
                color: "#FFFFFF",
                marginTop: "6px",
              }}
            >
              {d.isRoundTrip ? d.paxLabel : d.airline}
            </span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <span
              style={{
                fontSize: "20px",
                fontWeight: 600,
                letterSpacing: "1px",
                color: "#A7F3D0",
              }}
            >
              {d.isRoundTrip ? "EST. ROUND-TRIP / ADULT" : "ESTIMATED FARE / ADULT"}
            </span>
            <span
              style={{
                fontSize: `${d.priceFontSize}px`,
                fontWeight: 800,
                color: "#36CE66",
                lineHeight: 1.05,
                marginTop: "4px",
              }}
            >
              {d.price}
            </span>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: fonts.length > 0 ? fonts : undefined,
      headers: {
        "Cache-Control": "public, max-age=86400",
      },
    }
  );
}
