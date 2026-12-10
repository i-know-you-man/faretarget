import React from "react";
import type { Metadata } from "next";
import { TargetAirApp } from "@/components/TargetAirApp";
import { resolveServerCurrencyState } from "@/lib/currency-server";
import { buildHomepageFaqJsonLd } from "@/lib/homepage-faq";
import { getCachedDynamicRouteGuidesSync } from "@/lib/route-guides-live";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
    languages: {
      th: "/",
      en: "/?lang=en",
      de: "/de",
      "x-default": "/",
    },
  },
};

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ origin?: string; dest?: string; auto?: string; lang?: string; curr?: string }>;
}) {
  const sp = await searchParams;
  const initialLang = sp.lang === "en" ? "en" : sp.lang === "de" ? "de" : "th";
  const resolvedCurr = await resolveServerCurrencyState({
    queryCurr: sp.curr,
    routeLocale: initialLang,
  });
  const cachedRouteGuides = getCachedDynamicRouteGuidesSync(resolvedCurr.currency);
  const faqJsonLd = buildHomepageFaqJsonLd(initialLang);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <TargetAirApp
        initialLang={initialLang}
        initialCurrency={resolvedCurr.currency}
        hasServerCurrencyCookie={resolvedCurr.hasCookie}
        initialOrigin={sp.origin}
        initialDest={sp.dest}
        autoSearch={sp.auto === "1"}
        initialRouteGuides={cachedRouteGuides ?? undefined}
      />
    </>
  );
}
