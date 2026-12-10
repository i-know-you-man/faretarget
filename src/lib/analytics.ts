"use client";

export type AnalyticsParams = Record<string, string | number | boolean | undefined | null>;

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (...args: unknown[]) => void;
    __FT_ANALYTICS_MODE__?: "gtm" | "gtag" | "none";
  }
}

const MAX_STRING_LEN = 100;

function sanitizeParamValue(val: string | number | boolean): string | number | boolean {
  if (typeof val === "string") {
    return val.length > MAX_STRING_LEN ? val.slice(0, MAX_STRING_LEN) : val;
  }
  if (typeof val === "number" && !Number.isFinite(val)) {
    return 0;
  }
  return val;
}

export function cleanAnalyticsParams(params?: AnalyticsParams): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (!params) return out;
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    out[k] = sanitizeParamValue(v);
  }
  return out;
}

export function isAdminPath(pathname?: string | null): boolean {
  const path =
    pathname ?? (typeof window !== "undefined" ? window.location.pathname : "");
  return path.startsWith("/admin");
}

export function inferPageType(pathname: string): string {
  const clean =
    pathname === "/en" || pathname === "/de"
      ? "/"
      : pathname.startsWith("/en/") || pathname.startsWith("/de/")
        ? pathname.slice(3)
        : pathname;
  if (clean === "/" || clean === "") return "home";
  if (clean.startsWith("/admin")) return "admin";
  if (clean === "/blog") return "blog_index";
  if (clean.startsWith("/blog/")) return "blog_post";
  if (clean.startsWith("/flights/")) return "route_guide";
  if (clean.startsWith("/d/")) return "share_deal";
  if (
    clean === "/about" ||
    clean === "/contact" ||
    clean === "/privacy" ||
    clean === "/terms" ||
    clean === "/affiliate-disclosure" ||
    clean === "/impressum" ||
    clean === "/datenschutz"
  ) {
    return "legal";
  }
  return "other";
}

/**
 * Push a structured event to GTM `dataLayer` (or direct `gtag` fallback when GTM is absent).
 * Skips `/admin` routes so internal operations never pollute marketing funnel data.
 */
export function trackEvent(eventName: string, params?: AnalyticsParams): void {
  if (typeof window === "undefined") return;
  if (isAdminPath()) return;

  const cleaned = cleanAnalyticsParams(params);
  const mode = window.__FT_ANALYTICS_MODE__;

  if (mode === "gtag" && typeof window.gtag === "function") {
    window.gtag("event", eventName, cleaned);
    return;
  }

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: eventName,
    ...cleaned,
  });
}

export function trackAffiliateClick(params: {
  provider: "aviasales" | "google_flights" | "skyscanner";
  placement: "card" | "table" | "table_fallback" | "share_page";
  origin: string;
  destination: string;
  tripType?: string;
  airline?: string;
  rank?: number;
  priceThb?: number | null;
  displayCurrency?: string;
  shareCode?: string;
}): void {
  const priceThb =
    typeof params.priceThb === "number" && params.priceThb > 0
      ? Math.round(params.priceThb)
      : undefined;

  trackEvent("affiliate_click", {
    provider: params.provider,
    placement: params.placement,
    origin: params.origin,
    destination: params.destination,
    route: `${params.origin}->${params.destination}`,
    trip_type: params.tripType,
    airline: params.airline,
    rank: params.rank,
    price_thb: priceThb,
    value: priceThb,
    currency: priceThb !== undefined ? "THB" : undefined,
    display_currency: params.displayCurrency,
    share_code: params.shareCode,
  });
}

export function trackFlightSearch(params: {
  origin: string;
  destination: string;
  routesCount: number;
  tripType: string;
  plusDays: number;
  stopFilter: string;
  adults: number;
  children: number;
  currency: string;
  language: string;
  triggerSource: string;
}): void {
  trackEvent("flight_search", {
    origin: params.origin,
    destination: params.destination,
    routes_count: params.routesCount,
    trip_type: params.tripType,
    plus_days: params.plusDays,
    stop_filter: params.stopFilter,
    adults: params.adults,
    children: params.children,
    total_pax: params.adults + params.children,
    currency: params.currency,
    language: params.language,
    trigger_source: params.triggerSource,
  });
}

export function trackFlightSearchResults(params: {
  routesCount: number;
  okCount: number;
  noDirectCount: number;
  failedCount: number;
  cheapestPriceThb?: number | null;
  cheapestRoute?: string;
  providerMode: string;
  cacheHit: boolean;
  durationMs: number;
  currency: string;
  language: string;
}): void {
  trackEvent("flight_search_results", {
    routes_count: params.routesCount,
    ok_count: params.okCount,
    no_direct_count: params.noDirectCount,
    failed_count: params.failedCount,
    cheapest_price_thb:
      typeof params.cheapestPriceThb === "number"
        ? Math.round(params.cheapestPriceThb)
        : undefined,
    cheapest_route: params.cheapestRoute,
    provider_mode: params.providerMode,
    cache_hit: params.cacheHit,
    duration_ms: Math.round(params.durationMs),
    currency: params.currency,
    language: params.language,
  });
}

export function trackShareDeal(params: {
  method: "line_summary" | "copy_summary" | "native_share" | "copy_ticket";
  itemsCount: number;
  route?: string;
  shareCode?: string;
  priceThb?: number | null;
}): void {
  trackEvent("share_deal", {
    method: params.method,
    items_count: params.itemsCount,
    route: params.route,
    share_code: params.shareCode,
    price_thb:
      typeof params.priceThb === "number" ? Math.round(params.priceThb) : undefined,
  });
}

export function trackBoardingPassDownload(params: {
  placement: "card" | "lightbox";
  origin: string;
  destination: string;
  rank?: number;
  shareCode?: string;
}): void {
  trackEvent("download_boarding_pass", {
    placement: params.placement,
    origin: params.origin,
    destination: params.destination,
    route: `${params.origin}->${params.destination}`,
    rank: params.rank,
    share_code: params.shareCode,
  });
}

export function trackSeoCtaClick(params: {
  sourceType: "blog_post" | "blog_index" | "route_guide" | "share_page" | "home_directory";
  targetPath: string;
  origin?: string;
  destination?: string;
  slug?: string;
}): void {
  trackEvent("seo_cta_click", {
    source_type: params.sourceType,
    target_path: params.targetPath,
    origin: params.origin,
    destination: params.destination,
    slug: params.slug,
  });
}

export function trackLineOaClick(params: {
  placement:
    | "header"
    | "footer"
    | "about"
    | "contact"
    | "blog_post"
    | "route_guide"
    | "subscribe_widget";
  lineOaId?: string;
}): void {
  trackEvent("line_oa_click", {
    placement: params.placement,
    line_oa_id: params.lineOaId || "@463fiumb",
  });
}

export function trackEmailSubscribeSubmit(params: {
  preferredRegion: string;
  sourcePage: string;
  pagePath: string;
  language: "th" | "en";
  trigger?: string;
}): void {
  trackEvent("email_subscribe_submit", {
    preferred_region: params.preferredRegion,
    source_page: params.sourcePage,
    page_path: params.pagePath,
    language: params.language,
    trigger: params.trigger || "smart_deal_alert",
  });
}

export function trackEmailSubscribeSuccess(params: {
  preferredRegion: string;
  sourcePage: string;
  pagePath: string;
  language: "th" | "en";
  alreadySubscribed?: boolean;
}): void {
  trackEvent("email_subscribe_success", {
    preferred_region: params.preferredRegion,
    source_page: params.sourcePage,
    page_path: params.pagePath,
    language: params.language,
    already_subscribed: Boolean(params.alreadySubscribed),
  });
}

export function trackEmailSubscribeError(params: {
  preferredRegion: string;
  sourcePage: string;
  pagePath: string;
  language: "th" | "en";
  errorReason?: string;
}): void {
  trackEvent("email_subscribe_error", {
    preferred_region: params.preferredRegion,
    source_page: params.sourcePage,
    page_path: params.pagePath,
    language: params.language,
    error_reason: params.errorReason,
  });
}

export function trackGearAffiliateClick(params: {
  merchant: string;
  category: string;
  productSlug: string;
  placement: string;
  contextDest?: string;
  regionSlug?: string;
  provinceSlug?: string;
  isDynamicFallback?: boolean;
  language?: string;
  priceThb?: number | null;
}): void {
  const priceThb =
    typeof params.priceThb === "number" && params.priceThb > 0
      ? Math.round(params.priceThb)
      : undefined;

  trackEvent("gear_affiliate_click", {
    merchant: params.merchant,
    affiliate_category: params.category,
    product_slug: params.productSlug,
    placement: params.placement,
    context_dest: params.contextDest,
    region_slug: params.regionSlug,
    province_slug: params.provinceSlug,
    is_dynamic_fallback: Boolean(params.isDynamicFallback),
    language: params.language,
    price_thb: priceThb,
    value: priceThb,
    currency: priceThb !== undefined ? "THB" : undefined,
  });
}

export function trackGearDestinationSelect(params: {
  countryCode: string;
  regionSlug?: string;
  provinceSlug?: string;
  query?: string;
  language?: string;
}): void {
  trackEvent("gear_destination_select", {
    country_code: params.countryCode,
    region_slug: params.regionSlug,
    province_slug: params.provinceSlug,
    search_query: params.query,
    language: params.language,
  });
}
