"use client";

import React from "react";
import { trackEvent } from "@/lib/analytics";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";
import type { CurrencyCode } from "@/lib/types";
import { useCurrency } from "./CurrencyContext";

interface CurrencySwitcherProps {
  variant?: "dark" | "light" | "mobile-grid";
  className?: string;
  onSelectCurrency?: (nextCurrency: CurrencyCode) => void;
}

const CURRENCY_LABELS: Record<CurrencyCode, string> = {
  THB: "THB",
  EUR: "EUR",
  CHF: "CHF",
  USD: "USD",
};

export function CurrencySwitcher({
  variant = "dark",
  className = "",
  onSelectCurrency,
}: CurrencySwitcherProps) {
  const { currency, setCurrency } = useCurrency();

  const handleChange = (nextCurr: CurrencyCode) => {
    setCurrency(nextCurr);
    onSelectCurrency?.(nextCurr);
    trackEvent("filter_or_sort_change", {
      control: "currency",
      value: nextCurr,
    });
  };

  if (variant === "mobile-grid") {
    return (
      <div className={`ta-globe-curr-grid ${className}`.trim()}>
        {SUPPORTED_CURRENCIES.map((c) => (
          <button
            key={c}
            type="button"
            className={`ta-globe-chip${currency === c ? " active" : ""}`}
            onClick={() => handleChange(c)}
          >
            {CURRENCY_LABELS[c]}
          </button>
        ))}
      </div>
    );
  }

  return (
    <select
      aria-label="Currency"
      title="Currency"
      className={`${variant === "light" ? "ta-curr-light-select" : "ta-glass-select"} ${className}`.trim()}
      value={currency}
      onChange={(e) => handleChange(e.target.value as CurrencyCode)}
    >
      {SUPPORTED_CURRENCIES.map((c) => (
        <option key={c} value={c}>
          {CURRENCY_LABELS[c]}
        </option>
      ))}
    </select>
  );
}
