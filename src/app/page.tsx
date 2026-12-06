import React from "react";
import { TargetAirApp } from "@/components/TargetAirApp";
import { buildHomepageFaqJsonLd } from "@/lib/homepage-faq";
import { getCachedDynamicRouteGuidesSync } from "@/lib/route-guides-live";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ origin?: string; dest?: string; auto?: string }>;
}) {
  const sp = await searchParams;
  const cachedRouteGuides = getCachedDynamicRouteGuidesSync();
  const faqJsonLd = buildHomepageFaqJsonLd("th");

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      <TargetAirApp
        initialOrigin={sp.origin}
        initialDest={sp.dest}
        autoSearch={sp.auto === "1"}
        initialRouteGuides={cachedRouteGuides ?? undefined}
      />
    </>
  );
}
