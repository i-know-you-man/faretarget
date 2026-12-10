import { getCachedValue, setCachedValue } from "./cache";
import { FALLBACK_EXCHANGE_RATES, SUPPORTED_CURRENCIES } from "./currency";
import type { CurrencyCode } from "./types";

const FX_CACHE_KEY = "fx:thb:rates:v2";
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

export async function getLiveOrFallbackFxRates(): Promise<{
  rates: Record<CurrencyCode, number>;
  cached: boolean;
}> {
  const cached = getCachedValue<Record<CurrencyCode, number>>(FX_CACHE_KEY);
  if (cached) {
    return { rates: cached, cached: true };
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

  setCachedValue(FX_CACHE_KEY, rates, SIX_HOURS_MS);
  return { rates, cached: false };
}
