import React from "react";
import type { Metadata } from "next";
import { TargetAirApp } from "@/components/TargetAirApp";
import { getDefaultDeOriginForCountry } from "@/lib/catalog";
import { resolveServerCurrencyState } from "@/lib/currency-server";
import { buildHomepageFaqJsonLd } from "@/lib/homepage-faq";
import { getCachedDynamicRouteGuidesSync } from "@/lib/route-guides-live";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "FareTarget — Günstige Multi-City-Flüge & Preis-Radar für Asien",
  description:
    "Mehrere Abflughäfen in DACH (FRA, MUC, ZRH, VIE) mit flexiblen ±3 Tagen scannen, Direktflüge vs. 1-Stopp-Deals nach Thailand & Asien vergleichen.",
  alternates: {
    canonical: "/de",
    languages: {
      th: "/",
      en: "/?lang=en",
      de: "/de",
      "x-default": "/",
    },
  },
  openGraph: {
    title: "FareTarget — Multi-City Flugpreis-Radar (DACH → Thailand & Asien)",
    description:
      "Vergleiche Abflüge ab Frankfurt, München, Zürich und Wien gleichzeitig mit ±3 Tage Smart Scan in EUR & CHF.",
    type: "website",
    locale: "de_DE",
    url: "/de",
  },
};

export default async function GermanHomePage({
  searchParams,
}: {
  searchParams: Promise<{ origin?: string; dest?: string; auto?: string; curr?: string }>;
}) {
  const sp = await searchParams;
  const resolvedCurr = await resolveServerCurrencyState({
    queryCurr: sp.curr,
    routeLocale: "de",
  });
  const cachedRouteGuides = getCachedDynamicRouteGuidesSync(resolvedCurr.currency);
  const faqJsonLd = buildHomepageFaqJsonLd("de");
  const defaultOrigin = sp.origin || getDefaultDeOriginForCountry(resolvedCurr.countryCode);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <TargetAirApp
        initialLang="de"
        initialCurrency={resolvedCurr.currency}
        hasServerCurrencyCookie={resolvedCurr.hasCookie}
        initialOrigin={defaultOrigin}
        initialDest={sp.dest}
        autoSearch={sp.auto === "1"}
        initialRouteGuides={cachedRouteGuides ?? undefined}
      />
    </>
  );
}
