import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandIcon, TargetAirLogo } from "@/components/BrandIcons";
import { TrackedAffiliateLink, TrackedSeoLink } from "@/components/TrackedLinks";
import { FALLBACK_EXCHANGE_RATES, formatPrice, normalizeCurrency } from "@/lib/currency";
import { getDealByShareCode } from "@/lib/deals-store";
import { getBangkokTodayIso } from "@/lib/validation";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams?: Promise<{ curr?: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const sp = (searchParams ? await searchParams : {}) || {};
  const deal = await getDealByShareCode(code);
  if (!deal) {
    return { title: "Deal Not Found" };
  }
  const dealCurr = deal.currency || "THB";
  const dispCurr = normalizeCurrency(sp.curr) || dealCurr;
  const priceStr = deal.reference_price
    ? formatPrice(deal.reference_price, dispCurr, "en", FALLBACK_EXCHANGE_RATES, dealCurr)
    : "";
  const title = `${deal.origin} ➔ ${deal.city_name} (${deal.dest_iata}) ${priceStr} • FareTarget`;
  const desc = `${deal.dep_date}${deal.ret_date ? ` - ${deal.ret_date}` : ""} • ${deal.airline_summary} • ${deal.stops_label}`;
  const ogImg = `/api/og/${code}.png?v=3&curr=${dealCurr}`;

  return {
    title,
    description: desc,
    openGraph: {
      title,
      description: desc,
      images: [{ url: ogImg, width: 1200, height: 630, type: "image/png", alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
      images: [ogImg],
    },
  };
}

export default async function ShareDealPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams?: Promise<{ curr?: string; lang?: string; adults?: string; children?: string }>;
}) {
  const { code } = await params;
  const sp = (searchParams ? await searchParams : {}) || {};
  const deal = await getDealByShareCode(code);
  if (!deal) {
    redirect("/");
  }

  const dealCurr = deal.currency || "THB";
  const curr = normalizeCurrency(sp.curr) || dealCurr;
  const langParam = (sp.lang || "th").toLowerCase();
  const lang = langParam === "en" ? "en" : langParam === "de" ? "de" : "th";

  // Redirect expired ticket deals (departure date passed in Bangkok timezone)
  // to homepage with origin & destination pre-filled (without auto-scan)
  const todayBkk = getBangkokTodayIso();
  if (deal.dep_date && /^\d{4}-\d{2}-\d{2}$/.test(deal.dep_date) && deal.dep_date < todayBkk) {
    const qs = new URLSearchParams({
      origin: deal.origin,
      dest: deal.dest_iata,
      curr,
    });
    if (lang === "en") qs.set("lang", "en");
    redirect(`${lang === "de" ? "/de" : "/"}?${qs.toString()}`);
  }
  const adults = Math.max(1, Number(sp.adults || 1));
  const children = Math.max(0, Number(sp.children || 0));
  const isTh = lang === "th";
  const isDe = lang === "de";

  const priceStr = deal.reference_price
    ? formatPrice(
        deal.reference_price,
        curr,
        lang,
        FALLBACK_EXCHANGE_RATES,
        dealCurr
      )
    : isTh
      ? "ดูราคาล่าสุด"
      : isDe
        ? "Aktuellen Preis prüfen"
        : "Check live fare";

  const searchHomeHref = isDe
    ? `/de?origin=${encodeURIComponent(deal.origin)}&dest=${encodeURIComponent(deal.dest_iata)}&curr=${encodeURIComponent(curr)}&auto=1`
    : `/?origin=${encodeURIComponent(deal.origin)}&dest=${encodeURIComponent(deal.dest_iata)}${lang === "en" ? "&lang=en" : ""}&curr=${encodeURIComponent(curr)}&auto=1`;

  const avGoHref = `/go/${code}?p=aviasales&src=share_page&curr=${encodeURIComponent(curr)}&lang=${lang}&adults=${adults}&children=${children}`;
  const gfGoHref = `/go/${code}?p=google&src=share_page&curr=${encodeURIComponent(curr)}&lang=${lang}`;

  return (
    <div
      style={{
        minHeight: "100vh",
        background:
          "linear-gradient(135deg, #0A192F 0%, #1E1B4B 55%, #0F172A 100%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
    >
      <div style={{ marginBottom: 18 }}>
        <Link href={isDe ? "/de" : lang === "en" ? "/?lang=en" : "/"} className="ta-brand">
          <TargetAirLogo size={32} />
          <span>
            FARE<strong>TARGET</strong>
          </span>
        </Link>
      </div>

      <main
        style={{
          width: "100%",
          maxWidth: 480,
          background: "#FFFFFF",
          borderRadius: 20,
          padding: "28px 24px",
          boxShadow: "0 20px 50px rgba(0, 0, 0, 0.35)",
        }}
      >
        <div
          style={{
            fontSize: 12,
            letterSpacing: "0.14em",
            fontWeight: 800,
            color: "#0A192F",
            marginBottom: 12,
          }}
        >
          FARE<span style={{ color: "#16A34A" }}>TARGET</span> • SHARED FLIGHT DEAL
        </div>

        <h1 style={{ fontSize: 32, fontWeight: 800, color: "#0A192F", margin: "0 0 6px" }}>
          {deal.origin} ➔ {deal.dest_iata}
        </h1>

        <p style={{ fontSize: 14, color: "#475569", margin: "0 0 16px", lineHeight: 1.55 }}>
          {deal.city_name}, {deal.country_name} • {deal.dep_date}
          {deal.ret_date ? ` ⇄ ${deal.ret_date}` : ` (${deal.trip_type})`}
          <br />
          {deal.airline_summary} • {deal.stops_label}
        </p>

        <div style={{ fontSize: 34, fontWeight: 800, color: "#16A34A", marginBottom: 6 }}>
          {priceStr}{" "}
          <span style={{ fontSize: 14, color: "#64748B", fontWeight: 500 }}>
            {isTh ? "/ ท่าน (ราคาอ้างอิง)" : isDe ? "/ Person (Richtpreis)" : "/ adult (est. cache)"}
          </span>
        </div>
        <p style={{ fontSize: 12, color: "#64748B", margin: "0 0 20px" }}>
          {isTh
            ? "ราคาอ้างอิงจากแคชล่าสุด กดปุ่ม Aviasales หรือ Google Flights เพื่อดูราคาสด ณ ปัจจุบัน"
            : isDe
              ? "Richtpreis aus dem aktuellen Cache – klicke auf Aviasales oder Google Flights für aktuelle Live-Preise."
              : "Reference fare from recent cache; click Aviasales or Google Flights for live lowest prices."}
        </p>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
          <TrackedAffiliateLink
            provider="google_flights"
            placement="share_page"
            origin={deal.origin}
            destination={deal.dest_iata}
            tripType={deal.trip_type}
            airline={deal.airline_summary}
            priceThb={deal.reference_price}
            displayCurrency={curr}
            shareCode={code}
            href={gfGoHref}
            target="_blank"
            rel="nofollow noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              padding: "13px 14px",
              borderRadius: 12,
              fontSize: 14,
              fontWeight: 700,
              textDecoration: "none",
              background: "#F8FAFC",
              color: "#0A192F",
              border: "1.5px solid #CBD5E1",
            }}
          >
            <BrandIcon name="search" size={15} color="#0A192F" accent="#36CE66" />
            <span>{isTh ? "เช็ก Google Flights" : "Google Flights"}</span>
          </TrackedAffiliateLink>
          <TrackedAffiliateLink
            provider="aviasales"
            placement="share_page"
            origin={deal.origin}
            destination={deal.dest_iata}
            tripType={deal.trip_type}
            airline={deal.airline_summary}
            priceThb={deal.reference_price}
            displayCurrency={curr}
            shareCode={code}
            href={avGoHref}
            target="_blank"
            rel="sponsored nofollow noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 7,
              padding: "13px 14px",
              borderRadius: 12,
              fontSize: 14,
              fontWeight: 700,
              textDecoration: "none",
              background: "#0284C7",
              color: "#FFFFFF",
              boxShadow: "0 6px 16px rgba(2, 132, 199, 0.24)",
            }}
          >
            <BrandIcon name="radar_plane" size={18} color="#FFFFFF" accent="#86EFAC" />
            <span>{isTh ? "จองบน Aviasales" : "Aviasales"}</span>
          </TrackedAffiliateLink>
        </div>

        <TrackedSeoLink
          sourceType="share_page"
          origin={deal.origin}
          destination={deal.dest_iata}
          slug={code}
          href={searchHomeHref}
          style={{
            display: "block",
            textAlign: "center",
            padding: "11px 14px",
            borderRadius: 12,
            background: "#ECFDF5",
            color: "#047857",
            fontWeight: 700,
            fontSize: 13.5,
            textDecoration: "none",
            border: "1px solid #A7F3D0",
          }}
        >
          {isTh
            ? "🔍 สแกนวันเดินทางอื่น ๆ ของเส้นทางนี้ด้วย FareTarget"
            : isDe
              ? "Weitere Reisedaten für diese Strecke auf FareTarget scannen"
              : "🔍 Scan more dates for this route on FareTarget"}
        </TrackedSeoLink>
      </main>
    </div>
  );
}
