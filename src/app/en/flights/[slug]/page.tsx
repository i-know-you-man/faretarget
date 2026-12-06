import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SeoFlightGuideView } from "@/components/SeoFlightGuideView";
import { buildFlightGuideMetadata } from "@/lib/blog-i18n";
import { getDynamicRouteGuideBySlug } from "@/lib/route-guides-live";
import { getSeoRouteBySlug } from "@/lib/seo-routes";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getSeoRouteBySlug(slug);
  if (!guide) return { title: "Route Guide Not Found" };
  return buildFlightGuideMetadata(guide, "en");
}

export default async function EnglishSeoFlightGuidePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = await getDynamicRouteGuideBySlug(slug);
  if (!guide) {
    notFound();
  }

  return <SeoFlightGuideView guide={guide} lang="en" />;
}
