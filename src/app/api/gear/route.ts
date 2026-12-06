import { NextResponse } from "next/server";
import { getPublicGearProducts } from "@/lib/gear-store";

export async function GET() {
  const result = await getPublicGearProducts();
  return NextResponse.json(result, {
    headers: {
      "Cache-Control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600",
    },
  });
}
