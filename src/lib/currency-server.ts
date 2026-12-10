import { cookies, headers } from "next/headers";
import type { NextRequest } from "next/server";
import {
  CURRENCY_COOKIE_NAME,
  getDefaultCurrencyFromCountry,
  normalizeCurrency,
} from "./currency";
import type { CurrencyCode } from "./types";

export type RouteLocaleCode = "th" | "en" | "de";

export interface ResolvedServerCurrency {
  currency: CurrencyCode;
  hasCookie: boolean;
  countryCode: string;
}

/**
 * Resolves the active currency on Next.js Server Components using:
 * 1) Explicit URL query override (`?curr=...`) if valid
 * 2) Persistent user cookie (`ft_curr`)
 * 3) Cloudflare `CF-IPCountry` header fallback + route locale
 */
export async function resolveServerCurrencyState(opts?: {
  queryCurr?: string | null;
  routeLocale?: RouteLocaleCode;
}): Promise<ResolvedServerCurrency> {
  const routeLocale = opts?.routeLocale ?? "th";
  const fromQuery = normalizeCurrency(opts?.queryCurr);
  if (fromQuery) {
    return {
      currency: fromQuery,
      hasCookie: true,
      countryCode: "",
    };
  }

  let cookieCurr: CurrencyCode | null = null;
  let countryCode = "";

  try {
    const cookieStore = await cookies();
    cookieCurr = normalizeCurrency(cookieStore.get(CURRENCY_COOKIE_NAME)?.value);
  } catch {
    // Outside request scope during static generation
  }

  try {
    const headerStore = await headers();
    const cc = (headerStore.get("cf-ipcountry") || "").trim().toUpperCase();
    countryCode = cc && cc !== "XX" ? cc.slice(0, 8) : "";
  } catch {
    // Outside request scope during static generation
  }

  if (cookieCurr) {
    return {
      currency: cookieCurr,
      hasCookie: true,
      countryCode,
    };
  }

  return {
    currency: getDefaultCurrencyFromCountry(countryCode, routeLocale),
    hasCookie: false,
    countryCode,
  };
}

export function resolveRequestCurrency(
  req: NextRequest,
  explicitCurr?: string | null,
  routeLocale: RouteLocaleCode = "en"
): CurrencyCode {
  const fromExplicit = normalizeCurrency(explicitCurr);
  if (fromExplicit) return fromExplicit;

  const fromCookie = normalizeCurrency(req.cookies.get(CURRENCY_COOKIE_NAME)?.value);
  if (fromCookie) return fromCookie;

  const cc = (req.headers.get("cf-ipcountry") || "").trim().toUpperCase();
  return getDefaultCurrencyFromCountry(cc && cc !== "XX" ? cc : "", routeLocale);
}
