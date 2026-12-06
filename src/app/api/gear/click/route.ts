import { NextRequest, NextResponse } from "next/server";
import { recordGearClick } from "@/lib/gear-store";
import { collectRequestTelemetry } from "@/lib/request-meta";

interface ClickBeaconPayload {
  productSlug?: string;
  merchant?: string;
  category?: string;
  placement?: string;
  contextDest?: string;
  regionSlug?: string;
  provinceSlug?: string;
  lang?: string;
  targetUrl?: string;
  isDynamicFallback?: boolean;
}

export async function POST(req: NextRequest) {
  let body: ClickBeaconPayload = {};
  try {
    body = (await req.json()) as ClickBeaconPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const productSlug = String(body.productSlug || "").trim();
  if (!productSlug) {
    return NextResponse.json({ error: "Missing productSlug" }, { status: 400 });
  }

  const telemetry = await collectRequestTelemetry(req);
  await recordGearClick({
    productSlug,
    merchant: String(body.merchant || ""),
    category: String(body.category || ""),
    placement: String(body.placement || "home"),
    contextDest: String(body.contextDest || ""),
    regionSlug: String(body.regionSlug || ""),
    provinceSlug: String(body.provinceSlug || ""),
    lang: body.lang === "en" ? "en" : "th",
    targetUrl: String(body.targetUrl || ""),
    isDynamicFallback: Boolean(body.isDynamicFallback),
    visitorId: telemetry.visitorId,
    ipHash: telemetry.ipHash,
    countryCode: telemetry.countryCode,
    userCity: telemetry.userCity,
    userRegion: telemetry.userRegion,
    deviceType: telemetry.deviceType,
  });

  return NextResponse.json({ ok: true });
}
