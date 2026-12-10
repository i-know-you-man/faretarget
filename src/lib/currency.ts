import type { CurrencyCode, LangCode } from "./types";

export const SUPPORTED_CURRENCIES: CurrencyCode[] = ["THB", "EUR", "CHF", "USD"];

export const CURRENCY_COOKIE_NAME = "ft_curr";
export const CURRENCY_STORAGE_KEY = "ft_curr";

/** Approximate units per 1 THB used only for cross-currency conversion / FX fallback */
export const FALLBACK_EXCHANGE_RATES: Record<CurrencyCode, number> = {
  THB: 1.0,
  EUR: 0.027,
  CHF: 0.025,
  USD: 0.029,
};

const CURRENCY_FORMAT_LOCALES: Record<CurrencyCode, string> = {
  THB: "th-TH",
  EUR: "de-DE",
  CHF: "en-US",
  USD: "en-US",
};

export function normalizeCurrency(raw?: string | null): CurrencyCode | null {
  const clean = (raw || "").trim().toUpperCase();
  if (clean === "THB" || clean === "EUR" || clean === "CHF" || clean === "USD") {
    return clean;
  }
  return null;
}

export function getDefaultCurrencyFromCountry(
  countryCode?: string | null,
  routeLocale: "th" | "en" | "de" = "th"
): CurrencyCode {
  const cc = (countryCode || "").trim().toUpperCase();
  if (cc === "TH") return "THB";
  if (cc === "DE" || cc === "AT") return "EUR";
  if (cc === "CH") return "CHF";
  if (routeLocale === "de") return "EUR";
  if (routeLocale === "th") return "THB";
  return "USD";
}

export function getMinSaneFare(currency: CurrencyCode): number {
  return currency === "THB" ? 400 : 12;
}

export function roundCleanFare(value: number, currency: CurrencyCode = "THB"): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (currency === "THB") {
    return Math.round(value / 10) * 10;
  }
  return Math.round(value);
}

export function convertCurrency(
  amount: number | null | undefined,
  fromCurrency: CurrencyCode,
  toCurrency: CurrencyCode,
  rates: Record<CurrencyCode, number> = FALLBACK_EXCHANGE_RATES
): number | null {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return null;
  }
  if (fromCurrency === toCurrency) {
    return Math.round(amount);
  }
  const fromRate =
    fromCurrency === "THB" ? 1 : rates[fromCurrency] ?? FALLBACK_EXCHANGE_RATES[fromCurrency] ?? 1;
  const toRate =
    toCurrency === "THB" ? 1 : rates[toCurrency] ?? FALLBACK_EXCHANGE_RATES[toCurrency] ?? 1;
  const amountInThb = fromRate > 0 ? amount / fromRate : amount;
  return Math.round(amountInThb * toRate);
}

export function convertFromThb(
  amountThb: number | null | undefined,
  currency: CurrencyCode,
  rates: Record<CurrencyCode, number> = FALLBACK_EXCHANGE_RATES
): number | null {
  return convertCurrency(amountThb, "THB", currency, rates);
}

/**
 * Formats a fare already denominated in `currency` using `Intl.NumberFormat`
 * without applying any currency conversion.
 */
export function formatNativePrice(
  amount: number | null | undefined,
  currency: CurrencyCode
): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return "-";
  }
  const rounded = Math.round(amount);
  try {
    const locale = CURRENCY_FORMAT_LOCALES[currency] || "en-US";
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    })
      .format(rounded)
      .replace(/[\u00a0\u202f]/g, " ");
  } catch {
    return `${rounded.toLocaleString("en-US")} ${currency}`;
  }
}

export function formatPrice(
  amountInSource: number | null | undefined,
  targetCurrency: CurrencyCode,
  _lang?: LangCode,
  rates: Record<CurrencyCode, number> = FALLBACK_EXCHANGE_RATES,
  sourceCurrency: CurrencyCode = "THB"
): string {
  const converted = convertCurrency(amountInSource, sourceCurrency, targetCurrency, rates);
  if (converted === null) return "-";
  return formatNativePrice(converted, targetCurrency);
}

export function getCurrencyUnitLabel(currency: CurrencyCode, lang: LangCode): string {
  if (currency === "THB") {
    return lang === "th" ? "บาท" : "THB";
  }
  return currency;
}

export function getSliderStep(currency: CurrencyCode): number {
  return currency === "THB" ? 500 : 25;
}

export function getDefaultSliderMax(currency: CurrencyCode): number {
  return currency === "THB" ? 50000 : 2000;
}
