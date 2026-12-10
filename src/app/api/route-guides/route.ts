import { NextRequest, NextResponse } from "next/server";
import { normalizeCurrency } from "@/lib/currency";
import { getDynamicRouteGuides } from "@/lib/route-guides-live";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  // Key CDN response strictly off explicit ?currency= / ?curr= query param to avoid cache poisoning
  const currency = normalizeCurrency(sp.get("currency") || sp.get("curr")) || "THB";
  const { guides, cached } = await getDynamicRouteGuides(currency);
  return NextResponse.json(
    { currency, guides, cached },
    {
      headers: {
        "Cache-Control": "public, max-age=1800, s-maxage=3600, stale-while-revalidate=21600",
      },
    }
  );
}
