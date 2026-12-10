import { NextRequest, NextResponse } from "next/server";
import {
  DISABLED_GEAR_MERCHANTS,
  findGearProvinceBySlug,
  type GearMerchant,
} from "@/lib/gear-catalog";
import {
  buildTrackedPartnerUrl,
  getGearProductBySlug,
  recordGearClick,
} from "@/lib/gear-store";
import { collectRequestTelemetry } from "@/lib/request-meta";

function sanitizeToken(raw: string | null, maxLen = 40): string {
  return (raw || "")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, maxLen);
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const sp = req.nextUrl.searchParams;
  const placement = sanitizeToken(sp.get("src")) || "home";
  const contextDest = sanitizeToken(sp.get("dest")) || "GLOBAL";
  const regionSlug = sanitizeToken(sp.get("region")) || "";
  const provSlug = sanitizeToken(sp.get("prov")) || "";
  const lang = (sp.get("lang") || "th").toLowerCase() === "en" ? "en" : "th";

  const telemetry = await collectRequestTelemetry(req);

  // Dynamic Zero-Dead-End Fallback route for 77 provinces (disabled merchants redirect home)
  if (slug === "dyn") {
    const merchantRaw = (sp.get("merchant") || "klook").toLowerCase() as GearMerchant;
    if (DISABLED_GEAR_MERCHANTS.has(merchantRaw)) {
      return NextResponse.redirect(new URL("/", req.url), 302);
    }
    const merchant = "klook";
    const provObj = findGearProvinceBySlug(provSlug);
    const rawQuery = (sp.get("q") || provObj?.nameEn || provSlug || "Thailand").trim().slice(0, 80);
    const subId = `ft_dyn_${merchant}_${provSlug || contextDest}`.slice(0, 64);

    const category = "klook";
    const rawDestUrl = `https://www.klook.com/${lang === "th" ? "th/" : ""}search/result/?query=${encodeURIComponent(rawQuery)}`;

    const targetUrl = buildTrackedPartnerUrl(rawDestUrl, subId);

    await recordGearClick({
      productSlug: `dyn-${merchant}-${provSlug || "search"}`,
      merchant,
      category,
      placement,
      contextDest,
      regionSlug,
      provinceSlug: provSlug,
      lang,
      targetUrl,
      isDynamicFallback: true,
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

  // Curated DB / Catalog product lookup
  const product = await getGearProductBySlug(slug);
  if (!product || !product.is_active || DISABLED_GEAR_MERCHANTS.has(product.merchant)) {
    return NextResponse.redirect(new URL("/", req.url), 302);
  }

  const subId = `ft_gear_${placement}_${provSlug || contextDest}`.slice(0, 64);
  const targetUrl = buildTrackedPartnerUrl(
    product.affiliate_url || product.fallback_url,
    subId
  );

  await recordGearClick({
    productSlug: product.slug,
    merchant: product.merchant,
    category: product.category,
    placement,
    contextDest,
    regionSlug: regionSlug || product.region_slug,
    provinceSlug: provSlug,
    lang,
    targetUrl,
    isDynamicFallback: false,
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
