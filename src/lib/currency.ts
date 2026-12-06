import type { CurrencyCode, LangCode } from "./types";

export const SUPPORTED_CURRENCIES: CurrencyCode[] = [
  "THB",
  "USD",
  "CNY",
  "JPY",
  "EUR",
  "SGD",
];

export const FALLBACK_EXCHANGE_RATES: Record<CurrencyCode, number> = {
  THB: 1.0,
  USD: 0.029,
  CNY: 0.21,
  JPY: 4.45,
  EUR: 0.027,
  SGD: 0.039,
};

export function convertFromThb(
  amountThb: number | null | undefined,
  currency: CurrencyCode,
  rates: Record<CurrencyCode, number> = FALLBACK_EXCHANGE_RATES
): number | null {
  if (amountThb === null || amountThb === undefined || !Number.isFinite(amountThb)) {
    return null;
  }
  const rate = currency === "THB" ? 1 : rates[currency] ?? FALLBACK_EXCHANGE_RATES[currency] ?? 1;
  return Math.round(amountThb * rate);
}

export function formatPrice(
  amountThb: number | null | undefined,
  currency: CurrencyCode,
  lang: LangCode,
  rates: Record<CurrencyCode, number> = FALLBACK_EXCHANGE_RATES
): string {
  const converted = convertFromThb(amountThb, currency, rates);
  if (converted === null) return "-";
  const numStr = converted.toLocaleString("en-US");
  if (currency === "THB") {
    return `${numStr} ${lang === "th" ? "บาท" : "THB"}`;
  }
  return `${numStr} ${currency}`;
}

export function getCurrencyUnitLabel(currency: CurrencyCode, lang: LangCode): string {
  if (currency === "THB") {
    return lang === "th" ? "บาท" : "THB";
  }
  return currency;
}

export function getSliderStep(currency: CurrencyCode): number {
  switch (currency) {
    case "THB":
      return 500;
    case "JPY":
      return 1000;
    case "CNY":
      return 100;
    case "USD":
    case "EUR":
    case "SGD":
      return 15;
    default:
      return 500;
  }
}
