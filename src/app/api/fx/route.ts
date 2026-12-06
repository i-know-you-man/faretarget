import { NextResponse } from "next/server";
import { getCachedValue, setCachedValue } from "@/lib/cache";
import { FALLBACK_EXCHANGE_RATES, SUPPORTED_CURRENCIES } from "@/lib/currency";
import type { CurrencyCode } from "@/lib/types";

const CACHE_KEY = "fx:thb:rates";
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

export async function GET() {
  const cached = getCachedValue<Record<CurrencyCode, number>>(CACHE_KEY);
  if (cached) {
    return NextResponse.json(
      { rates: cached, cached: true },
      { headers: { "Cache-Control": "public, max-age=3600" } }
    );
  }

  const rates: Record<CurrencyCode, number> = { ...FALLBACK_EXCHANGE_RATES };
  try {
    const resp = await fetch("https://open.er-api.com/v6/latest/THB", {
      headers: { "User-Agent": "FareTarget/2.0" },
      signal: AbortSignal.timeout(1800),
    });
    if (resp.ok) {
      const json = (await resp.json()) as { rates?: Record<string, number> };
      if (json.rates) {
        for (const code of SUPPORTED_CURRENCIES) {
          const val = json.rates[code];
          if (typeof val === "number" && val > 0) {
            rates[code] = val;
          }
        }
      }
    }
  } catch {
    // Fallback rates preserved
  }

  setCachedValue(CACHE_KEY, rates, SIX_HOURS_MS);
  return NextResponse.json(
    { rates, cached: false },
    { headers: { "Cache-Control": "public, max-age=3600" } }
  );
}
