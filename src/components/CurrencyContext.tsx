"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  CURRENCY_COOKIE_NAME,
  CURRENCY_STORAGE_KEY,
  FALLBACK_EXCHANGE_RATES,
  getDefaultCurrencyFromCountry,
  normalizeCurrency,
} from "@/lib/currency";
import type { CurrencyCode } from "@/lib/types";

interface CurrencyContextValue {
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  countryCode: string;
  hasExplicitPreference: boolean;
  setCurrency: (next: CurrencyCode) => void;
  applyRouteLocaleDefault: (routeLocale: "th" | "en" | "de") => void;
}

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: "THB",
  rates: FALLBACK_EXCHANGE_RATES,
  countryCode: "",
  hasExplicitPreference: false,
  setCurrency: () => {},
  applyRouteLocaleDefault: () => {},
});

function writeCurrencyPersistence(curr: CurrencyCode) {
  try {
    window.localStorage.setItem(CURRENCY_STORAGE_KEY, curr);
  } catch {
    // Ignore storage restrictions
  }
  try {
    document.cookie = `${CURRENCY_COOKIE_NAME}=${encodeURIComponent(curr)}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // Ignore cookie restrictions
  }
}

function readCurrencyCookie(): CurrencyCode | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${CURRENCY_COOKIE_NAME}=([^;]+)`));
  return match ? normalizeCurrency(decodeURIComponent(match[1])) : null;
}

export function CurrencyProvider({
  initialCurrency = "THB",
  hasServerCookie = false,
  initialCountryCode = "",
  children,
}: {
  initialCurrency?: CurrencyCode;
  hasServerCookie?: boolean;
  initialCountryCode?: string;
  children: React.ReactNode;
}) {
  const [currency, setCurrencyState] = useState<CurrencyCode>(initialCurrency);
  const [hasExplicitPreference, setHasExplicitPreference] = useState<boolean>(hasServerCookie);
  const [rates, setRates] = useState<Record<CurrencyCode, number>>(FALLBACK_EXCHANGE_RATES);
  const [countryCode] = useState<string>(initialCountryCode);

  useEffect(() => {
    let alive = true;
    try {
      const sp = new URLSearchParams(window.location.search);
      const fromQuery = normalizeCurrency(sp.get("curr"));
      if (fromQuery) {
        setCurrencyState(fromQuery);
        setHasExplicitPreference(true);
        writeCurrencyPersistence(fromQuery);
      } else if (hasServerCookie) {
        writeCurrencyPersistence(initialCurrency);
      } else {
        const stored = normalizeCurrency(window.localStorage.getItem(CURRENCY_STORAGE_KEY));
        if (stored) {
          setCurrencyState(stored);
          setHasExplicitPreference(true);
          writeCurrencyPersistence(stored);
        }
      }
    } catch {
      // Non-fatal
    }

    fetch("/api/fx")
      .then((r) => r.json() as Promise<{ rates?: Record<CurrencyCode, number> }>)
      .then((data) => {
        if (alive && data?.rates) {
          setRates(data.rates);
        }
      })
      .catch(() => {});

    return () => {
      alive = false;
    };
  }, [hasServerCookie, initialCurrency]);

  const setCurrency = useCallback((next: CurrencyCode) => {
    const valid = normalizeCurrency(next) || "THB";
    setCurrencyState(valid);
    setHasExplicitPreference(true);
    writeCurrencyPersistence(valid);
  }, []);

  const applyRouteLocaleDefault = useCallback(
    (routeLocale: "th" | "en" | "de") => {
      if (hasExplicitPreference) return;
      if (readCurrencyCookie()) return;
      try {
        if (normalizeCurrency(window.localStorage.getItem(CURRENCY_STORAGE_KEY))) {
          return;
        }
      } catch {
        // Ignore storage errors
      }
      const nextDefault = getDefaultCurrencyFromCountry(countryCode, routeLocale);
      setCurrencyState(nextDefault);
    },
    [countryCode, hasExplicitPreference]
  );

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        rates,
        countryCode,
        hasExplicitPreference,
        setCurrency,
        applyRouteLocaleDefault,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  return useContext(CurrencyContext);
}
