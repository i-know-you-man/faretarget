import { NextResponse } from "next/server";
import { getDynamicRouteGuides } from "@/lib/route-guides-live";

export async function GET() {
  const { guides, cached } = await getDynamicRouteGuides();
  return NextResponse.json(
    { guides, cached },
    {
      headers: {
        "Cache-Control": "public, max-age=1800, s-maxage=3600, stale-while-revalidate=21600",
      },
    }
  );
}
