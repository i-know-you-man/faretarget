import { NextRequest, NextResponse } from "next/server";
import { normalizeCurrency } from "@/lib/currency";
import { getDealByShareCode, recordAffiliateClick } from "@/lib/deals-store";
import { collectRequestTelemetry } from "@/lib/request-meta";
import type { CurrencyCode, LangCode } from "@/lib/types";
import {
  buildAviasalesSearchUrl,
  buildGoogleFlightsUrl,
  buildSkyscannerUrl,
} from "@/lib/urls";

function getSafeAviasalesTicketUrl(raw?: string | null): string | null {
  const clean = (raw || "").trim();
  if (!clean || !clean.includes("t=")) return null;
  try {
    const parsed = new URL(clean, "https://www.aviasales.com");
    if (
      parsed.protocol === "https:" &&
      (parsed.hostname === "www.aviasales.com" || parsed.hostname === "aviasales.com") &&
      parsed.pathname.startsWith("/search/")
    ) {
      return parsed.toString();
    }
  } catch {
    // Ignore malformed URLs
  }
  return null;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const sp = req.nextUrl.searchParams;
  const provider = (sp.get("p") || "aviasales").toLowerCase();
  const source = sp.get("src") || "card";
  const langParam = (sp.get("lang") || "th").toLowerCase();
  const lang: LangCode = langParam === "en" ? "en" : langParam === "de" ? "de" : "th";
  const adults = Math.max(1, Number(sp.get("adults") || 1));
  const children = Math.max(0, Number(sp.get("children") || 0));

  const storedDeal = await getDealByShareCode(code);
  const currency: CurrencyCode =
    normalizeCurrency(sp.get("curr")) || storedDeal?.currency || "THB";

  const fbOrigin = (sp.get("o") || "").trim().toUpperCase();
  const fbDest = (sp.get("d") || "").trim().toUpperCase();
  const fbDep = (sp.get("dep") || "").trim();
  const fbRetRaw = (sp.get("ret") || "").trim();
  const fbRet = /^\d{4}-\d{2}-\d{2}$/.test(fbRetRaw) ? fbRetRaw : null;
  const fbTicketUrl = getSafeAviasalesTicketUrl(sp.get("u"));
  const hasValidFallback =
    /^[A-Z]{3}$/.test(fbOrigin) &&
    /^[A-Z]{3}$/.test(fbDest) &&
    /^\d{4}-\d{2}-\d{2}$/.test(fbDep);

  if (!storedDeal && !hasValidFallback) {
    return NextResponse.redirect(new URL("/", req.url), 302);
  }

  const origin = storedDeal ? storedDeal.origin : fbOrigin;
  const destIata = storedDeal ? storedDeal.dest_iata : fbDest;
  const depDate = storedDeal ? storedDeal.dep_date : fbDep;
  const retDate = storedDeal ? storedDeal.ret_date : fbRet;
  const tripType = storedDeal ? storedDeal.trip_type : retDate ? "Round-trip" : "One-way";
  const directOnly = storedDeal
    ? storedDeal.stop_filter === "Direct Flight Only (Nonstop)"
    : sp.get("dir") === "1";
  const ticketLink =
    getSafeAviasalesTicketUrl(storedDeal?.aviasales_url) || fbTicketUrl;

  const marker = (process.env.TRAVELPAYOUTS_MARKER || "").trim();
  const utmCampaign = (sp.get("utm_c") || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24);
  const subId = `ft_${code}_${source}${utmCampaign ? `_${utmCampaign}` : ""}`.slice(0, 64);
  let targetUrl: string;

  if (provider === "google") {
    targetUrl = buildGoogleFlightsUrl({
      depDate,
      originCodes: [origin],
      destCodes: [destIata],
      retDate,
      currency,
      lang,
    });
  } else if (provider === "skyscanner") {
    targetUrl = buildSkyscannerUrl({
      origin,
      destination: destIata,
      depDate,
      retDate,
      tripType,
      adults,
      children,
      currency,
      directOnly,
    });
  } else {
    targetUrl = buildAviasalesSearchUrl({
      origin,
      destination: destIata,
      depDate,
      retDate,
      adults,
      children,
      currency,
      lang,
      marker,
      subId,
      ticketLink,
    });
  }

  const telemetry = await collectRequestTelemetry(req);
  await recordAffiliateClick({
    shareCode: code,
    provider,
    source,
    route: `${origin}->${destIata}`,
    targetUrl,
    visitorId: telemetry.visitorId,
    ipHash: telemetry.ipHash,
    countryCode: telemetry.countryCode,
    userCity: telemetry.userCity,
    userRegion: telemetry.userRegion,
    deviceType: telemetry.deviceType,
  });

  return NextResponse.redirect(targetUrl, {
    status: 302,
    headers: {
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
