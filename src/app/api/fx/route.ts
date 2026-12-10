import { NextResponse } from "next/server";
import { getLiveOrFallbackFxRates } from "@/lib/fx-rates";

export async function GET() {
  const { rates, cached } = await getLiveOrFallbackFxRates();
  return NextResponse.json(
    { rates, cached },
    { headers: { "Cache-Control": "public, max-age=3600" } }
  );
}
