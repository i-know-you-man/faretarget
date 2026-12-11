"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { EmailSubscribeWidget } from "@/components/EmailSubscribeWidget";
import { SmartDateRangePicker } from "@/components/SmartDateRangePicker";
import {
  trackAffiliateClick,
  trackEvent,
  trackFlightSearch,
  trackFlightSearchResults,
  trackSeoCtaClick,
  trackShareDeal,
} from "@/lib/analytics";
import {
  cleanAirlineDisplay,
  FALLBACK_MACROS,
  FALLBACK_PRIMARY_HUBS,
  formatFlightTime24h,
  getCatalogDisplayLabel,
  getCompactCodeSummaryLabel,
  getDefaultSubAirports,
  getMacroHubs,
  INSTANT_FALLBACK_CATALOG,
  ORIGIN_MULTI_BANGKOK,
  getDefaultDeOriginForCountry,
  getQuickTripPresets,
  resolveAirlineIata,
} from "@/lib/catalog";
import {
  convertCurrency,
  formatPrice,
  getCurrencyUnitLabel,
  getDefaultSliderMax,
  getSliderStep,
} from "@/lib/currency";
import {
  formatEstimatedDateRange,
  formatFlexBadgeLabel,
  formatTimeAgo,
  getStopFilterLabel,
  getT,
} from "@/lib/i18n";
import {
  type DynamicSeoRouteGuide,
  getLocalizedRouteTitle,
  sortRouteGuidesForLocale,
  toStaticDynamicGuides,
} from "@/lib/seo-routes";
import type {
  AirportCatalogBundle,
  AirportInfo,
  CatalogItem,
  CurrencyCode,
  FlightResultItem,
  LangCode,
  RouteRowInput,
  RowValidationError,
  SearchResponsePayload,
  SearchTriggerSource,
  SearchTypeEventPayload,
  SmartPlusDays,
  StopFilter,
  TripType,
} from "@/lib/types";
import {
  buildDealGoRedirectUrl,
  formatFamilyChatSummary,
  formatLineSummaryText,
} from "@/lib/urls";
import { addDaysIso, getBangkokTodayIso, validateSearchRows } from "@/lib/validation";
import { AdSlot } from "./AdSlot";
import { BoardingPassCard } from "./BoardingPassCard";
import { BrandIcon, DropdownChevron, TargetAirLogo } from "./BrandIcons";
import { useCurrency } from "./CurrencyContext";
import { CurrencySwitcher } from "./CurrencySwitcher";
import { HomepageFaqSection } from "./HomepageFaqSection";
import { PartnerTrustBar } from "./PartnerTrustBar";
import { SmartAirportPicker } from "./SmartAirportPicker";
import { SubAirportPopover } from "./SubAirportPopover";
import { SiteFooter } from "./SiteFooter";
import { TravelGearSection } from "./TravelGearSection";

function playAirportChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(587.33, now);
    g1.gain.setValueAtTime(0, now);
    g1.gain.linearRampToValueAtTime(0.24, now + 0.05);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc1.connect(g1);
    g1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.45);

    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(880, now + 0.35);
    g2.gain.setValueAtTime(0, now + 0.35);
    g2.gain.linearRampToValueAtTime(0.26, now + 0.4);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    osc2.connect(g2);
    g2.connect(ctx.destination);
    osc2.start(now + 0.35);
    osc2.stop(now + 0.95);
  } catch {
    // ignore audio block
  }
}

function formatCompactMonthHint(isoDate: string | null | undefined, lang: LangCode): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return "";
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return "";
  return new Intl.DateTimeFormat(lang === "th" ? "th-TH" : lang === "de" ? "de-DE" : "en-US", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }).format(dt);
}

interface TargetAirAppProps {
  initialLang?: LangCode;
  initialCurrency?: CurrencyCode;
  hasServerCurrencyCookie?: boolean;
  initialOrigin?: string;
  initialDest?: string;
  autoSearch?: boolean;
  initialRouteGuides?: DynamicSeoRouteGuide[];
}

type SortColKey =
  | "ref_price"
  | "total_price"
  | "outbound"
  | "return"
  | "dest_city"
  | "best_date";

export function TargetAirApp({
  initialLang = "th",
  initialCurrency,
  hasServerCurrencyCookie = false,
  initialOrigin,
  initialDest,
  autoSearch = false,
  initialRouteGuides,
}: TargetAirAppProps) {
  const todayBkk = useMemo(() => getBangkokTodayIso(), []);
  const defaultDep = useMemo(() => addDaysIso(todayBkk, 30), [todayBkk]);
  const defaultRet = useMemo(() => addDaysIso(todayBkk, 37), [todayBkk]);

  const [lang, setLang] = useState<LangCode>(initialLang);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [mobileGlobeOpen, setMobileGlobeOpen] = useState(false);
  const {
    currency: ctxCurrency,
    rates,
    countryCode,
    hasExplicitPreference,
    applyRouteLocaleDefault,
  } = useCurrency();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    setHydrated(true);
  }, []);
  useEffect(() => {
    applyRouteLocaleDefault(initialLang);
  }, [initialLang, applyRouteLocaleDefault]);
  const currency: CurrencyCode =
    !hydrated && !hasServerCurrencyCookie && initialCurrency
      ? initialCurrency
      : hasExplicitPreference
        ? ctxCurrency
        : initialCurrency || ctxCurrency;
  const [routeGuides, setRouteGuides] = useState<DynamicSeoRouteGuide[]>(
    () => initialRouteGuides || toStaticDynamicGuides()
  );
  const [popularRoutesExpanded, setPopularRoutesExpanded] = useState(false);
  const searchStackRef = useRef<HTMLDivElement | null>(null);

  const sortedRouteGuides = useMemo(() => {
    const byPrice = [...routeGuides].sort((a, b) => {
      const priceA =
        typeof a.minRoundTripThb === "number" && a.minRoundTripThb > 0
          ? a.minRoundTripThb
          : a.avgRoundTripThb || Number.MAX_SAFE_INTEGER;
      const priceB =
        typeof b.minRoundTripThb === "number" && b.minRoundTripThb > 0
          ? b.minRoundTripThb
          : b.avgRoundTripThb || Number.MAX_SAFE_INTEGER;
      if (priceA !== priceB) return priceA - priceB;
      const timeA = a.updatedAt ? Date.parse(a.updatedAt) || 0 : 0;
      const timeB = b.updatedAt ? Date.parse(b.updatedAt) || 0 : 0;
      return timeB - timeA;
    });
    return sortRouteGuidesForLocale(byPrice, lang);
  }, [routeGuides, lang]);

  const [catalog, setCatalog] = useState<CatalogItem[]>(INSTANT_FALLBACK_CATALOG);
  const [macros, setMacros] = useState<Record<string, string[]>>(FALLBACK_MACROS);
  const [primaryHubs, setPrimaryHubs] = useState<Record<string, string[]>>(FALLBACK_PRIMARY_HUBS);
  const [airports, setAirports] = useState<Record<string, AirportInfo>>({});
  const [airlineIataMap, setAirlineIataMap] = useState<Record<string, string>>({});

  const [rows, setRows] = useState<RouteRowInput[]>(() => {
    const orig =
      initialOrigin ||
      (initialLang === "de" ? getDefaultDeOriginForCountry(countryCode) : ORIGIN_MULTI_BANGKOK);
    const dest = initialDest || "";
    return [
      {
        id: 1,
        origin: orig,
        dest,
        originSubAirports: getDefaultSubAirports(orig, "orig", FALLBACK_MACROS, FALLBACK_PRIMARY_HUBS),
        destSubAirports: dest
          ? getDefaultSubAirports(dest, "dest", FALLBACK_MACROS, FALLBACK_PRIMARY_HUBS)
          : undefined,
        depDate: defaultDep,
        retDate: defaultRet,
      },
    ];
  });

  const [plusDays, setPlusDays] = useState<SmartPlusDays>(1);
  const [datePickerState, setDatePickerState] = useState<{
    open: boolean;
    rowId: number;
    activeField: "dep" | "ret";
  }>({ open: false, rowId: 1, activeField: "dep" });
  const [tripType, setTripType] = useState<TripType>("One-way");
  const [stopFilter, setStopFilter] = useState<StopFilter>("Direct Flight Only (Nonstop)");
  const [adults, setAdults] = useState(1);
  const [childrenCount, setChildrenCount] = useState(0);
  const [paxOpen, setPaxOpen] = useState(false);
  const [notifyOnComplete, setNotifyOnComplete] = useState(true);
  const [searchCollapsed, setSearchCollapsed] = useState(false);
  const [formBodyCollapsed, setFormBodyCollapsed] = useState(false);

  const [rowErrors, setRowErrors] = useState<RowValidationError[]>([]);
  const [globalError, setGlobalError] = useState<string>("");

  // Scanning state
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<{
    completed: number;
    total: number;
    activeText: string;
    doneItems: string[];
    routeBadge: string;
  }>({
    completed: 0,
    total: 1,
    activeText: "",
    doneItems: [],
    routeBadge: "",
  });
  const abortCtrlRef = useRef<AbortController | null>(null);

  // Results state (strictly per-browser session, never leaked across users!)
  const [results, setResults] = useState<FlightResultItem[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [providerMode, setProviderMode] = useState<"travelpayouts" | "demo">("demo");
  const [cacheHit, setCacheHit] = useState(false);
  const [durationMs, setDurationMs] = useState(0);

  // Budget filter & sorting
  const [budgetMinThb, setBudgetMinThb] = useState(0);
  const [budgetMaxThb, setBudgetMaxThb] = useState(() => getDefaultSliderMax(currency));
  const [sliderMaxThb, setSliderMaxThb] = useState(() => getDefaultSliderMax(currency));
  const prevCurrencyRef = useRef<CurrencyCode>(currency);
  const [sortCol, setSortCol] = useState<SortColKey>("ref_price");
  const [sortAsc, setSortAsc] = useState(true);

  // UI feedback toast
  const [toastMsg, setToastMsg] = useState("");

  const paxRef = useRef<HTMLDivElement>(null);
  const langRef = useRef<HTMLDivElement>(null);
  const mobileGlobeRef = useRef<HTMLDivElement>(null);
  const resultsCardsRef = useRef<HTMLElement>(null);
  const sessionIdRef = useRef<string>("web");
  const visitorIdRef = useRef<string>("");
  const triggerSourceRef = useRef<SearchTriggerSource>(autoSearch ? "seo_route" : "manual");
  const utmRef = useRef<{ source?: string; medium?: string; campaign?: string }>({});

  const tr = getT(lang);
  const isTh = lang === "th";
  const isDe = lang === "de";
  const totalPax = adults + childrenCount;

  useEffect(() => {
    const prevCurr = prevCurrencyRef.current;
    if (prevCurr === currency) return;
    prevCurrencyRef.current = currency;
    const step = getSliderStep(currency);
    setSliderMaxThb((prev) => {
      const conv = convertCurrency(prev, prevCurr, currency, rates);
      return conv !== null && conv > 0
        ? Math.max(step * 4, Math.ceil(conv / step) * step)
        : getDefaultSliderMax(currency);
    });
    setBudgetMinThb((prev) => {
      if (prev <= 0) return 0;
      const conv = convertCurrency(prev, prevCurr, currency, rates);
      return conv !== null ? Math.max(0, Math.floor(conv / step) * step) : 0;
    });
    setBudgetMaxThb((prev) => {
      const conv = convertCurrency(prev, prevCurr, currency, rates);
      return conv !== null && conv > 0
        ? Math.max(step * 4, Math.ceil(conv / step) * step)
        : getDefaultSliderMax(currency);
    });
  }, [currency, rates]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  // Initialize anonymous session ID, persistent visitor ID, & capture UTM parameters on mount
  useEffect(() => {
    const genAnonId = (prefix: string) =>
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      let sid = window.sessionStorage.getItem("ft_sid");
      if (!sid) {
        sid = genAnonId("ft");
        window.sessionStorage.setItem("ft_sid", sid);
      }
      sessionIdRef.current = sid;

      let vid = window.localStorage.getItem("ft_vid");
      if (!vid) {
        vid = genAnonId("vid");
        window.localStorage.setItem("ft_vid", vid);
      }
      visitorIdRef.current = vid;
      document.cookie = `ft_vid=${encodeURIComponent(vid)}; path=/; max-age=31536000; SameSite=Lax`;

      const sp = new URLSearchParams(window.location.search);
      utmRef.current = {
        source: sp.get("utm_source") || undefined,
        medium: sp.get("utm_medium") || undefined,
        campaign: sp.get("utm_campaign") || undefined,
      };
    } catch {
      // Ignore storage/URL errors in restricted browser modes
    }
  }, []);

  const trackSearchTypeEvent = (
    ev: Omit<SearchTypeEventPayload, "sessionId" | "visitorId" | "lang" | "pagePath">
  ) => {
    try {
      const payload: SearchTypeEventPayload = {
        ...ev,
        sessionId: sessionIdRef.current,
        visitorId: visitorIdRef.current || undefined,
        lang,
        pagePath: typeof window !== "undefined" ? window.location.pathname : "/",
      };
      fetch("/api/search/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Non-fatal
    }
  };

  // Hydrate full 2,554 airport catalog + FX rates on mount
  useEffect(() => {
    let alive = true;
    fetch("/data/airports-catalog.json")
      .then((r) => r.json() as Promise<AirportCatalogBundle>)
      .then((bundle) => {
        if (!alive) return;
        setCatalog(bundle.catalog);
        setMacros(bundle.macros);
        setPrimaryHubs(bundle.primaryHubs);
        setAirports(bundle.airports);
        setAirlineIataMap(bundle.airlineIataMap || {});
      })
      .catch(() => {});

    return () => {
      alive = false;
    };
  }, []);

  const loadedGuidesCurrencyRef = useRef<CurrencyCode | null>(
    initialRouteGuides && initialRouteGuides.some((g) => g.priceSource !== "static")
      ? initialRouteGuides[0]?.currency || "THB"
      : null
  );

  useEffect(() => {
    if (loadedGuidesCurrencyRef.current === currency) return;
    let alive = true;
    fetch(`/api/route-guides?currency=${encodeURIComponent(currency)}`)
      .then((r) => r.json() as Promise<{ guides?: DynamicSeoRouteGuide[] }>)
      .then((data) => {
        if (alive && Array.isArray(data?.guides) && data.guides.length > 0) {
          loadedGuidesCurrencyRef.current = currency;
          setRouteGuides(data.guides);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [currency]);

  // Dismiss popovers on outside click
  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (paxOpen && paxRef.current && !paxRef.current.contains(target)) {
        setPaxOpen(false);
      }
      if (langMenuOpen && langRef.current && !langRef.current.contains(target)) {
        setLangMenuOpen(false);
      }
      if (mobileGlobeOpen && mobileGlobeRef.current && !mobileGlobeRef.current.contains(target)) {
        setMobileGlobeOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, [paxOpen, langMenuOpen, mobileGlobeOpen]);

  // Toast auto-clear
  useEffect(() => {
    if (!toastMsg) return;
    const id = setTimeout(() => setToastMsg(""), 3200);
    return () => clearTimeout(id);
  }, [toastMsg]);

  const showToast = (msg: string) => setToastMsg(msg);

  const handleSelectRowCode = (rowId: number, side: "orig" | "dest", code: string) => {
    triggerSourceRef.current = "manual";
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        const nextSubs = getDefaultSubAirports(code, side, macros, primaryHubs);
        if (side === "orig") {
          return {
            ...r,
            origin: code,
            originUnmatchedText: "",
            originSubAirports: nextSubs.length > 0 ? nextSubs : undefined,
          };
        }
        return {
          ...r,
          dest: code,
          destUnmatchedText: "",
          destSubAirports: nextSubs.length > 0 ? nextSubs : undefined,
        };
      })
    );
    setRowErrors((prev) => prev.filter((e) => !(e.rowId === rowId && e.field === side)));
    setGlobalError("");
  };

  const handleSwapRow = (rowId: number) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== rowId) return r;
        if (!r.dest && !r.destUnmatchedText) return r;
        return {
          ...r,
          origin: r.dest || ORIGIN_MULTI_BANGKOK,
          dest: r.origin,
          originSubAirports: r.destSubAirports,
          destSubAirports: r.originSubAirports,
          originUnmatchedText: r.destUnmatchedText,
          destUnmatchedText: r.originUnmatchedText,
        };
      })
    );
    setRowErrors((prev) => prev.filter((e) => e.rowId !== rowId));
  };

  const applyQuickPreset = (
    origin: string,
    dest: string,
    placement: "search_bar" | "empty_state" = "search_bar",
    presetId?: string
  ) => {
    triggerSourceRef.current = "preset_chip";
    trackSearchTypeEvent({
      eventType: "preset_click",
      inputSlot: "preset",
      selectedCode: dest,
      selectedLabel: `${origin}->${dest}`,
    });
    trackEvent("preset_click", {
      preset_id: presetId || `${origin}_${dest}`,
      origin,
      destination: dest,
      placement,
      language: lang,
    });
    setRows((prev) => {
      const targetIdx = prev.findIndex((r) => !r.dest);
      const idx = targetIdx >= 0 ? targetIdx : 0;
      return prev.map((r, i) => {
        if (i !== idx) return r;
        return {
          ...r,
          origin,
          dest,
          originUnmatchedText: "",
          destUnmatchedText: "",
          originSubAirports: getDefaultSubAirports(origin, "orig", macros, primaryHubs),
          destSubAirports: getDefaultSubAirports(dest, "dest", macros, primaryHubs),
        };
      });
    });
    setRowErrors([]);
    setGlobalError("");
    setSearchCollapsed(false);

    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        const el = searchStackRef.current;
        if (el) {
          const rect = el.getBoundingClientRect();
          const targetTop = Math.max(0, rect.top + window.scrollY - 24);
          window.scrollTo({ top: targetTop, behavior: "smooth" });
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    }
  };

  const runSearch = async (retryRouteUids?: string[]) => {
    setGlobalError("");
    const check = validateSearchRows(rows, tripType, plusDays, macros, primaryHubs, airports);
    if (check.errors.length > 0 && Object.keys(airports).length > 0) {
      setRowErrors(check.errors);
      const general = check.errors.find((e) => e.field === "general");
      if (general) {
        setGlobalError(
          isTh
            ? general.messageTh
            : isDe
              ? general.messageDe || general.messageEn
              : general.messageEn
        );
      }
      setSearchCollapsed(false);
      return;
    }

    setRowErrors([]);
    const targetSpecs = retryRouteUids?.length
      ? check.specs.filter((s) => retryRouteUids.includes(s.routeUid))
      : check.specs;

    const origPreview = Array.from(new Set(targetSpecs.flatMap((s) => s.origins))).slice(0, 3).join(", ");
    const destPreview = Array.from(new Set(targetSpecs.map((s) => s.destIata))).slice(0, 4).join(", ");
    const routeBadge = `${origPreview || "BKK"} ➔ ${destPreview}`;

    if (notifyOnComplete && typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }

    const ctrl = new AbortController();
    abortCtrlRef.current = ctrl;
    setIsScanning(true);
    trackFlightSearch({
      origin: origPreview || "BKK",
      destination: destPreview || "ANY",
      routesCount: Math.max(1, targetSpecs.length || rows.length),
      tripType,
      plusDays,
      stopFilter,
      adults,
      children: childrenCount,
      currency,
      language: lang,
      triggerSource: retryRouteUids?.length ? "retry" : triggerSourceRef.current,
    });
    setScanProgress({
      completed: 0,
      total: Math.max(1, targetSpecs.length || rows.length),
      activeText: isTh
        ? "กำลังเชื่อมต่อระบบสแกนราคา..."
        : isDe
          ? "Flugsuche wird initialisiert..."
          : "Initializing flight scan...",
      doneItems: [],
      routeBadge,
    });

    try {
      const resp = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify({
          rows,
          tripType,
          stopFilter,
          plusDays,
          adults,
          children: childrenCount,
          currency,
          lang,
          retryRouteUids,
          sessionId: sessionIdRef.current,
          visitorId: visitorIdRef.current || undefined,
          triggerSource: retryRouteUids?.length ? "retry" : triggerSourceRef.current,
          utmSource: utmRef.current.source,
          utmMedium: utmRef.current.medium,
          utmCampaign: utmRef.current.campaign,
        }),
      });

      if (!resp.ok) {
        const errBody = (await resp.json().catch(() => ({}))) as {
          error?: string;
          validationErrors?: RowValidationError[];
        };
        if (errBody.validationErrors) setRowErrors(errBody.validationErrors);
        setGlobalError(
          errBody.error ||
            (isTh
              ? "ไม่สามารถค้นหาได้ กรุณาตรวจสอบข้อมูล"
              : isDe
                ? "Suchfehler, bitte Eingaben prüfen"
                : "Search validation error")
        );
        setIsScanning(false);
        setSearchCollapsed(false);
        return;
      }

      const reader = resp.body?.getReader();
      if (!reader) throw new Error("Empty response stream");

      const decoder = new TextDecoder();
      let buffer = "";
      let finalPayload: SearchResponsePayload | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line) as {
            type: string;
            total?: number;
            completed?: number;
            activeText?: string;
            doneText?: string;
            payload?: SearchResponsePayload;
            error?: string;
          };

          if (ev.type === "init" && ev.total) {
            setScanProgress((p) => ({ ...p, total: ev.total || p.total }));
          } else if (ev.type === "progress") {
            setScanProgress((p) => ({
              ...p,
              completed: ev.completed ?? p.completed,
              total: ev.total ?? p.total,
              activeText: ev.activeText || p.activeText,
              doneItems: ev.doneText
                ? [...p.doneItems.slice(-4), ev.doneText]
                : p.doneItems,
            }));
          } else if (ev.type === "done" && ev.payload) {
            finalPayload = ev.payload;
          } else if (ev.type === "error") {
            throw new Error(ev.error || "Scan error");
          }
        }
      }

      if (finalPayload) {
        let nextResults = finalPayload.results;
        if (retryRouteUids?.length) {
          const byUid = new Map(finalPayload.results.map((r) => [r.route_uid, r]));
          nextResults = results.map((old) => byUid.get(old.route_uid) || old);
          nextResults.sort(
            (a, b) => (a.reference_price ?? 9_999_999) - (b.reference_price ?? 9_999_999)
          );
        }

        setResults(nextResults);
        setLastUpdated(finalPayload.lastUpdated);
        setProviderMode(finalPayload.provider);
        setCacheHit(finalPayload.cacheHit);
        setDurationMs(finalPayload.durationMs);

        const priced = nextResults.filter((r) => r.status === "OK" && r.reference_price);
        const noDirectCnt = nextResults.filter(
          (r) => r.status === "No Direct Flight" || r.status === "No Flights"
        ).length;
        const failedCnt = nextResults.filter((r) => r.status === "Failed").length;
        const sortedPriced = [...priced].sort(
          (a, b) => (a.reference_price ?? 0) - (b.reference_price ?? 0)
        );
        const cheapest = sortedPriced[0];

        trackFlightSearchResults({
          routesCount: nextResults.length,
          okCount: priced.length,
          noDirectCount: noDirectCnt,
          failedCount: failedCnt,
          cheapestPriceThb: cheapest?.reference_price ?? undefined,
          cheapestRoute: cheapest ? `${cheapest.origin}->${cheapest.dest_iata}` : undefined,
          providerMode: finalPayload.provider,
          cacheHit: finalPayload.cacheHit,
          durationMs: finalPayload.durationMs,
          currency,
          language: lang,
        });

        if (priced.length > 0) {
          const step = getSliderStep(currency);
          const maxP = Math.max(
            ...priced.map(
              (r) => convertCurrency(r.reference_price, r.currency || "THB", currency, rates) || 0
            )
          );
          const upper = Math.max(step * 4, Math.ceil(maxP / step) * step);
          setSliderMaxThb(upper);
          setBudgetMinThb(0);
          setBudgetMaxThb(upper);
        }

        setSearchCollapsed(true);

        if (priced.length > 0) {
          requestAnimationFrame(() => {
            setTimeout(() => {
              resultsCardsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 120);
          });
        }

        if (notifyOnComplete) {
          playAirportChime();
          const best = priced[0];
          if (best && typeof Notification !== "undefined" && Notification.permission === "granted") {
            new Notification(
              isTh
                ? "✈️ FareTarget: สแกนราคาตั๋วเสร็จแล้ว!"
                : isDe
                  ? "FareTarget: Flugscan abgeschlossen!"
                  : "✈️ FareTarget: Flight Scan Complete!",
              {
                body: isTh
                  ? `ราคาถูกสุด ${best.origin} ➔ ${best.dest_iata} เพียง ${formatPrice(best.reference_price, currency, lang, rates, best.currency || "THB")}`
                  : isDe
                    ? `Günstigster Flug ${best.origin} ➔ ${best.dest_iata} ab ${formatPrice(best.reference_price, currency, lang, rates, best.currency || "THB")}`
                    : `Cheapest ${best.origin} ➔ ${best.dest_iata} at ${formatPrice(best.reference_price, currency, lang, rates, best.currency || "THB")}`,
              }
            );
          }
        }
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        showToast(isTh ? "⏹ หยุดสแกนแล้ว" : isDe ? "Scan gestoppt" : "⏹ Scan stopped");
      } else {
        setGlobalError(
          err instanceof Error
            ? err.message
            : isTh
              ? "เกิดข้อผิดพลาดระหว่างค้นหา กรุณาลองใหม่"
              : isDe
                ? "Suchfehler aufgetreten, bitte erneut versuchen."
                : "Search error, please try again."
        );
      }
    } finally {
      setIsScanning(false);
      abortCtrlRef.current = null;
    }
  };

  // Optional auto-search when navigated from SEO route guide CTA
  const autoRanRef = useRef(false);
  useEffect(() => {
    if (autoSearch && !autoRanRef.current && Object.keys(airports).length > 0 && rows[0]?.dest) {
      autoRanRef.current = true;
      runSearch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSearch, airports]);

  const validResults = useMemo(
    () =>
      results
        .filter((r) => r.status === "OK" && r.reference_price !== null)
        .sort((a, b) => (a.reference_price ?? 0) - (b.reference_price ?? 0)),
    [results]
  );

  const noDirectResults = useMemo(
    () => results.filter((r) => r.status === "No Direct Flight" || r.status === "No Flights"),
    [results]
  );

  const failedResults = useMemo(
    () => results.filter((r) => r.status === "Failed"),
    [results]
  );

  const filteredValid = useMemo(
    () =>
      validResults.filter((r) => {
        const dispPrice =
          convertCurrency(r.reference_price, r.currency || "THB", currency, rates) ?? 0;
        return dispPrice >= budgetMinThb && dispPrice <= budgetMaxThb;
      }),
    [validResults, budgetMinThb, budgetMaxThb, currency, rates]
  );

  const sortedTableValid = useMemo(() => {
    const arr = [...filteredValid];
    arr.sort((a, b) => {
      let cmp = 0;
      if (sortCol === "ref_price") {
        cmp = (a.reference_price ?? 0) - (b.reference_price ?? 0);
      } else if (sortCol === "total_price") {
        cmp = (a.reference_price ?? 0) * totalPax - (b.reference_price ?? 0) * totalPax;
      } else if (sortCol === "outbound") {
        cmp = a.outbound_price - b.outbound_price;
      } else if (sortCol === "return") {
        cmp = a.return_price - b.return_price;
      } else if (sortCol === "dest_city") {
        cmp = a.city_name.localeCompare(b.city_name);
      } else if (sortCol === "best_date") {
        cmp = a.dep_date.localeCompare(b.dep_date);
      }
      return sortAsc ? cmp : -cmp;
    });
    return arr;
  }, [filteredValid, sortCol, sortAsc, totalPax]);

  const selectedShareItems = filteredValid;

  const familySummaryText = useMemo(() => {
    if (selectedShareItems.length === 0) return "";
    return formatFamilyChatSummary({
      items: selectedShareItems,
      airports,
      tripType: selectedShareItems[0].trip_type,
      stopFilter: selectedShareItems[0].stop_filter,
      adults,
      children: childrenCount,
      sliderMaxThb: budgetMaxThb,
      timestampStr: lastUpdated || todayBkk,
      currency,
      lang,
      rates,
      shareBaseUrl: typeof window !== "undefined" ? window.location.origin : "",
    });
  }, [
    selectedShareItems,
    airports,
    adults,
    childrenCount,
    budgetMaxThb,
    lastUpdated,
    todayBkk,
    currency,
    lang,
    rates,
  ]);

  const topLineShareUrl = useMemo(() => {
    const base =
      typeof window !== "undefined" ? window.location.origin : "https://faretarget.com";
    const top = selectedShareItems[0];
    if (top?.share_code) {
      return `${base}/d/${top.share_code}`;
    }
    return base;
  }, [selectedShareItems]);

  const lineSummaryText = useMemo(() => {
    if (selectedShareItems.length === 0) return "";
    return formatLineSummaryText({
      items: selectedShareItems,
      airports,
      tripType: selectedShareItems[0].trip_type,
      adults,
      children: childrenCount,
      currency,
      lang,
      rates,
      shareBaseUrl: typeof window !== "undefined" ? window.location.origin : "",
    });
  }, [selectedShareItems, airports, adults, childrenCount, currency, lang, rates]);

  const topHit = filteredValid[0];
  const secondPrice = filteredValid[1]?.reference_price ?? null;

  const compactSummary = useMemo(() => {
    const r0 = rows[0];
    const origTxt = r0
      ? getCompactCodeSummaryLabel(
          r0.origin,
          r0.originSubAirports,
          catalog,
          macros,
          primaryHubs,
          airports,
          "orig",
          lang
        )
      : "Bangkok (BKK, DMK)";
    const destTxt = r0
      ? getCompactCodeSummaryLabel(
          r0.dest,
          r0.destSubAirports,
          catalog,
          macros,
          primaryHubs,
          airports,
          "dest",
          lang
        )
      : "";
    const extraCount = rows.filter((r) => r.dest).length - 1;
    const plusTxt =
      plusDays === 0
        ? isTh
          ? "(ตรงเป๊ะ)"
          : isDe
            ? "(Exakt)"
            : "(Exact)"
        : `(${formatFlexBadgeLabel(plusDays, lang)})`;
    const tripLbl = tripType === "Round-trip" ? tr.roundTrip : tr.oneWay;
    const paxTxt = isTh
      ? `ผู้ใหญ่ ${adults} ท่าน${childrenCount > 0 ? `, เด็ก ${childrenCount} ท่าน` : ""}`
      : isDe
        ? `${adults} Erw.${childrenCount > 0 ? `, ${childrenCount} Kind.` : ""}`
        : `${adults} Adult${adults > 1 ? "s" : ""}${childrenCount > 0 ? `, ${childrenCount} Child` : ""}`;
    const stopLbl = getStopFilterLabel(stopFilter, lang);
    const depFormatted = formatEstimatedDateRange(r0?.depDate || defaultDep, plusDays, lang);
    const retFormatted =
      tripType === "Round-trip" && r0?.retDate
        ? formatEstimatedDateRange(r0.retDate, plusDays, lang)
        : "";
    const dateRange =
      tripType === "Round-trip" && retFormatted
        ? `${depFormatted} ➔ ${retFormatted} ${plusTxt}`
        : `${depFormatted} ${plusTxt}`;
    return { origTxt, destTxt, extraCount, dateRange, tripLbl, paxTxt, stopLbl };
  }, [rows, catalog, macros, primaryHubs, airports, lang, plusDays, isTh, tripType, tr, adults, childrenCount, stopFilter, defaultDep]);

  const copyText = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    showToast(message);
  };

  const handleShareSingleCard = async (text: string, item: FlightResultItem) => {
    const shareUrl =
      typeof window !== "undefined" && item.share_code
        ? `${window.location.origin}/d/${item.share_code}?curr=${currency}&lang=${lang}&adults=${adults}&children=${childrenCount}&utm_source=share_card&utm_medium=social_share`
        : item.aviasales_url;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `✈️ ${item.city_name} (${item.origin} ➔ ${item.dest_iata})`,
          text,
          url: shareUrl,
        });
        trackShareDeal({
          method: "native_share",
          itemsCount: 1,
          route: `${item.origin}->${item.dest_iata}`,
          shareCode: item.share_code,
          priceThb: item.reference_price,
        });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    trackShareDeal({
      method: "copy_ticket",
      itemsCount: 1,
      route: `${item.origin}->${item.dest_iata}`,
      shareCode: item.share_code,
      priceThb: item.reference_price,
    });
    await copyText(text, tr.shareSuccessToast);
  };

  const handleShareSummary = async () => {
    if (!familySummaryText) return;
    const topItem = selectedShareItems[0];
    const shareUrl =
      typeof window !== "undefined" && topItem?.share_code
        ? `${window.location.origin}/d/${topItem.share_code}?curr=${currency}&lang=${lang}&adults=${adults}&children=${childrenCount}`
        : typeof window !== "undefined"
          ? window.location.href
          : "https://faretarget.com";

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: isTh
            ? `✈️ FareTarget • สรุปดีลตั๋วเครื่องบิน (${selectedShareItems.length} เส้นทาง)`
            : isDe
              ? `FareTarget • Flugdeals (${selectedShareItems.length} Routen)`
              : `✈️ FareTarget • Flight Deals (${selectedShareItems.length} routes)`,
          text: familySummaryText,
          url: shareUrl,
        });
        trackShareDeal({
          method: "native_share",
          itemsCount: selectedShareItems.length,
          route: topItem ? `${topItem.origin}->${topItem.dest_iata}` : undefined,
          shareCode: topItem?.share_code,
          priceThb: topItem?.reference_price,
        });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }

    trackShareDeal({
      method: "copy_summary",
      itemsCount: selectedShareItems.length,
      route: topItem ? `${topItem.origin}->${topItem.dest_iata}` : undefined,
      shareCode: topItem?.share_code,
      priceThb: topItem?.reference_price,
    });
    await copyText(familySummaryText, tr.copiedSummaryToast);
  };

  const pct = Math.min(
    100,
    Math.round((scanProgress.completed * 100) / Math.max(1, scanProgress.total))
  );

  const heroCompact = (searchCollapsed && results.length > 0) || isScanning;
  const paxButtonLabel = isTh
    ? `ผู้ใหญ่ ${adults} ${tr.adultUnit}${
        childrenCount > 0 ? `, เด็ก ${childrenCount} ${tr.adultUnit}` : ""
      }`
    : `${adults} ${adults > 1 ? tr.adults : tr.adultUnit}${
        childrenCount > 0 ? `, ${childrenCount} ${tr.children}` : ""
      }`;
  const paxMobileLabel = isTh
    ? `ผู้ใหญ่ ${adults} ${tr.adultUnit}${childrenCount > 0 ? `, เด็ก ${childrenCount}` : ""}`
    : isDe
      ? `${adults} Erw.${childrenCount > 0 ? `, ${childrenCount} K.` : ""}`
      : `${adults} ${adults > 1 ? tr.adults : tr.adultUnit}${childrenCount > 0 ? `, ${childrenCount} Chd` : ""}`;

  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          style={{
            position: "fixed",
            top: 18,
            right: 18,
            zIndex: 99999,
            background: "#0A192F",
            color: "#FFFFFF",
            border: "1px solid #36CE66",
            borderRadius: 12,
            padding: "10px 16px",
            fontSize: "0.86rem",
            fontWeight: 700,
            boxShadow: "0 12px 28px rgba(10, 25, 47, 0.25)",
          }}
        >
          {toastMsg}
        </div>
      )}

      {/* ============================================================
          OTELIER RADIANT 4-CORNER MESH HERO
         ============================================================ */}
      <header className={`ta-hero${heroCompact ? " ta-hero-compact" : ""}`}>
        <div className="ta-container">
          {/* Top Nav */}
          <div className="ta-topnav">
            <Link href="/" className="ta-brand">
              <TargetAirLogo size={34} />
              <span>
                FARE<strong>TARGET</strong>
              </span>
            </Link>

            <div className="ta-topnav-right">
              <div className="ta-desktop-locale-controls">
                <CurrencySwitcher variant="dark" />

                <LanguageSwitcher
                  lang={lang}
                  thHref="/"
                  enHref="/?lang=en"
                  deHref="/de"
                  onSelectLang={(nextLang) => {
                    setLang(nextLang);
                    trackEvent("filter_or_sort_change", {
                      control: "language",
                      value: nextLang,
                    });
                  }}
                />
              </div>

              <div className="ta-mobile-globe-wrap" ref={mobileGlobeRef}>
                <button
                  type="button"
                  className="ta-mobile-globe-btn"
                  aria-label={isTh ? "ภาษาและสกุลเงิน" : isDe ? "Sprache & Währung" : "Language & Currency"}
                  aria-expanded={mobileGlobeOpen}
                  onClick={() => setMobileGlobeOpen((o) => !o)}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="2" y1="12" x2="22" y2="12" />
                    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                  </svg>
                </button>
                {mobileGlobeOpen && (
                  <div className="ta-mobile-globe-pop">
                    <div className="ta-globe-sec-lbl">
                      {isTh ? "ภาษา (Language)" : isDe ? "Sprache" : "Language"}
                    </div>
                    <div className="ta-globe-lang-grid">
                      {isDe ? (
                        <>
                          <Link
                            href="/"
                            className="ta-globe-chip"
                            onClick={() => setMobileGlobeOpen(false)}
                          >
                            ไทย (TH)
                          </Link>
                          <Link
                            href="/?lang=en"
                            className="ta-globe-chip"
                            onClick={() => setMobileGlobeOpen(false)}
                          >
                            English (EN)
                          </Link>
                          <button
                            type="button"
                            className="ta-globe-chip active"
                            onClick={() => setMobileGlobeOpen(false)}
                          >
                            Deutsch (DE)
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className={`ta-globe-chip${lang === "th" ? " active" : ""}`}
                            onClick={() => {
                              setLang("th");
                              setMobileGlobeOpen(false);
                              trackEvent("filter_or_sort_change", {
                                control: "language",
                                value: "th",
                              });
                            }}
                          >
                            ไทย (TH)
                          </button>
                          <button
                            type="button"
                            className={`ta-globe-chip${lang === "en" ? " active" : ""}`}
                            onClick={() => {
                              setLang("en");
                              setMobileGlobeOpen(false);
                              trackEvent("filter_or_sort_change", {
                                control: "language",
                                value: "en",
                              });
                            }}
                          >
                            English (EN)
                          </button>
                          <Link
                            href="/de"
                            className="ta-globe-chip"
                            onClick={() => setMobileGlobeOpen(false)}
                          >
                            Deutsch (DE)
                          </Link>
                        </>
                      )}
                    </div>
                    <div className="ta-globe-sec-lbl">
                      {isTh ? "สกุลเงิน (Currency)" : isDe ? "Währung" : "Currency"}
                    </div>
                    <CurrencySwitcher
                      variant="mobile-grid"
                      onSelectCurrency={() => setMobileGlobeOpen(false)}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Compact Summary Bar vs Full Search Form */}
          {isScanning ? (
            <div className="ta-compact-bar">
              <div className="ta-compact-summary">
                <strong>
                  {compactSummary.origTxt}{" "}
                  <span style={{ color: "#A7F3D0" }}>➔</span>{" "}
                  {compactSummary.destTxt}
                </strong>
                {compactSummary.extraCount > 0 && (
                  <span
                    style={{
                      background: "rgba(255,255,255,0.22)",
                      padding: "2px 8px",
                      borderRadius: 9999,
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  >
                    +{compactSummary.extraCount} {isTh ? "เส้นทาง" : isDe ? "weitere" : "more"}
                  </span>
                )}
                <span style={{ opacity: 0.35 }}>|</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <BrandIcon name="calendar" size={14} color="#FFFFFF" accent="#36CE66" />
                  {compactSummary.dateRange}
                </span>
                <span style={{ opacity: 0.35 }}>|</span>
                <span>
                  {compactSummary.tripLbl} • {compactSummary.paxTxt} • {compactSummary.stopLbl}
                </span>
              </div>
            </div>
          ) : heroCompact ? (
            <div className="ta-compact-bar">
              <div className="ta-compact-summary">
                <strong>
                  {compactSummary.origTxt}{" "}
                  <span style={{ color: "#A7F3D0" }}>➔</span>{" "}
                  {compactSummary.destTxt}
                </strong>
                {compactSummary.extraCount > 0 && (
                  <span
                    style={{
                      background: "rgba(255,255,255,0.22)",
                      padding: "2px 8px",
                      borderRadius: 9999,
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  >
                    +{compactSummary.extraCount} {isTh ? "เส้นทาง" : isDe ? "weitere" : "more"}
                  </span>
                )}
                <span style={{ opacity: 0.35 }}>|</span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <BrandIcon name="calendar" size={14} color="#FFFFFF" accent="#36CE66" />
                  {compactSummary.dateRange}
                </span>
                <span style={{ opacity: 0.35 }}>|</span>
                <span>
                  {compactSummary.tripLbl} • {compactSummary.paxTxt} • {compactSummary.stopLbl}
                </span>
              </div>
              <div className="ta-compact-actions">
                <button
                  type="button"
                  className="ta-compact-edit"
                  onClick={() => setSearchCollapsed(false)}
                >
                  <span>{tr.editSearch}</span>
                  <DropdownChevron size={13} />
                </button>
                <button
                  type="button"
                  className="ta-compact-rescan"
                  onClick={() => runSearch()}
                >
                  <BrandIcon name="sync" size={14} color="#FFFFFF" accent="#FFFFFF" />
                  <span>{tr.rescan}</span>
                </button>
              </div>
            </div>
          ) : (
            <div>
              <h1 className="ta-h1">{tr.heroTitle}</h1>
              <p className="ta-h1-sub">{tr.heroSubtitle}</p>

              {/* Two Stacked Elevated White Cards */}
              <div ref={searchStackRef} className="ta-search-stack">
                {/* Card 1: Top Control Bar */}
                <div className="ta-control-card">
                  <div className="ta-card-topbar">
                    <div className="ta-ctrl-cluster">
                      {/* Group 1: Trip Type & Flexible Date Scan Window */}
                      <div className="ta-ctrl-group">
                        {/* Trip Type Segmented Pill */}
                        <div className="ta-trip-toggle" role="radiogroup" aria-label="Trip Type">
                          <button
                            type="button"
                            className={`ta-trip-opt${tripType === "One-way" ? " active" : ""}`}
                            onClick={() => {
                              setTripType("One-way");
                              trackEvent("filter_or_sort_change", {
                                control: "trip_type",
                                value: "One-way",
                              });
                            }}
                          >
                            {tr.oneWay}
                          </button>
                          <button
                            type="button"
                            className={`ta-trip-opt${tripType === "Round-trip" ? " active" : ""}`}
                            onClick={() => {
                              setTripType("Round-trip");
                              trackEvent("filter_or_sort_change", {
                                control: "trip_type",
                                value: "Round-trip",
                              });
                            }}
                          >
                            {tr.roundTrip}
                          </button>
                        </div>
                      </div>

                      <span className="ta-ctrl-divider" aria-hidden="true" />

                      {/* Group 2: Passengers & Stops Filter */}
                      <div className="ta-ctrl-group">
                        {/* Passenger Popover */}
                        <div className="ta-pax-wrap" style={{ position: "relative" }} ref={paxRef}>
                          <button
                            type="button"
                            className="ta-pax-btn"
                            onClick={() => setPaxOpen((o) => !o)}
                          >
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                              <BrandIcon name="passengers" size={14} color="#0a192f" accent="#36CE66" />
                              <span className="ta-pax-label-desktop">{paxButtonLabel}</span>
                              <span className="ta-pax-label-mobile">{paxMobileLabel}</span>
                            </span>
                            <DropdownChevron size={13} />
                          </button>

                          {paxOpen && (
                            <div
                              style={{
                                position: "absolute",
                                top: "calc(100% + 8px)",
                                left: 0,
                                zIndex: 400,
                                background: "#FFFFFF",
                                color: "#0F172A",
                                borderRadius: 16,
                                border: "1px solid #CBD5E1",
                                boxShadow: "0 16px 36px rgba(15, 23, 42, 0.2)",
                                padding: "16px 18px",
                                width: "min(320px, calc(100vw - 32px))",
                                display: "flex",
                                flexDirection: "column",
                                gap: 12,
                              }}
                            >
                              <div style={{ fontSize: "0.78rem", color: "#64748B" }}>{tr.paxHint}</div>

                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                <div>
                                  <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>{tr.adults}</div>
                                  <div style={{ fontSize: "0.76rem", color: "#64748B" }}>{tr.adultsSub}</div>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                  <button
                                    type="button"
                                    disabled={adults <= 1}
                                    onClick={() => setAdults((a) => Math.max(1, a - 1))}
                                    style={{
                                      width: 34,
                                      height: 34,
                                      borderRadius: "50%",
                                      border: "1.5px solid #CBD5E1",
                                      background: "#FFFFFF",
                                      fontWeight: 700,
                                      cursor: adults <= 1 ? "not-allowed" : "pointer",
                                      opacity: adults <= 1 ? 0.45 : 1,
                                    }}
                                  >
                                    −
                                  </button>
                                  <strong style={{ minWidth: 18, textAlign: "center" }}>{adults}</strong>
                                  <button
                                    type="button"
                                    disabled={adults + childrenCount >= 9}
                                    onClick={() =>
                                      setAdults((a) => (a + childrenCount < 9 ? a + 1 : a))
                                    }
                                    style={{
                                      width: 34,
                                      height: 34,
                                      borderRadius: "50%",
                                      border: "1.5px solid #CBD5E1",
                                      background: "#FFFFFF",
                                      fontWeight: 700,
                                      cursor: adults + childrenCount >= 9 ? "not-allowed" : "pointer",
                                      opacity: adults + childrenCount >= 9 ? 0.45 : 1,
                                    }}
                                  >
                                    +
                                  </button>
                                </div>
                              </div>

                              <div style={{ height: 1, background: "#E2E8F0" }} />

                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                <div>
                                  <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>{tr.children}</div>
                                  <div style={{ fontSize: "0.76rem", color: "#64748B" }}>{tr.childrenSub}</div>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                  <button
                                    type="button"
                                    disabled={childrenCount <= 0}
                                    onClick={() => setChildrenCount((c) => Math.max(0, c - 1))}
                                    style={{
                                      width: 34,
                                      height: 34,
                                      borderRadius: "50%",
                                      border: "1.5px solid #CBD5E1",
                                      background: "#FFFFFF",
                                      fontWeight: 700,
                                      cursor: childrenCount <= 0 ? "not-allowed" : "pointer",
                                      opacity: childrenCount <= 0 ? 0.45 : 1,
                                    }}
                                  >
                                    −
                                  </button>
                                  <strong style={{ minWidth: 18, textAlign: "center" }}>
                                    {childrenCount}
                                  </strong>
                                  <button
                                    type="button"
                                    disabled={adults + childrenCount >= 9}
                                    onClick={() =>
                                      setChildrenCount((c) => (adults + c < 9 ? c + 1 : c))
                                    }
                                    style={{
                                      width: 34,
                                      height: 34,
                                      borderRadius: "50%",
                                      border: "1.5px solid #CBD5E1",
                                      background: "#FFFFFF",
                                      fontWeight: 700,
                                      cursor: adults + childrenCount >= 9 ? "not-allowed" : "pointer",
                                      opacity: adults + childrenCount >= 9 ? 0.45 : 1,
                                    }}
                                  >
                                    +
                                  </button>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => setPaxOpen(false)}
                                style={{
                                  background: "#36CE66",
                                  color: "#0A192F",
                                  border: "none",
                                  borderRadius: 9999,
                                  padding: "9px 16px",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                {tr.paxConfirm}
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Stops Filter */}
                        <div className="ta-stops-wrap">
                          <select
                            aria-label="Flight Stops"
                            className="ta-stops-select"
                            value={stopFilter}
                            onChange={(e) => {
                              const nextStop = e.target.value as StopFilter;
                              setStopFilter(nextStop);
                              trackEvent("filter_or_sort_change", {
                                control: "stop_filter",
                                value: nextStop,
                              });
                            }}
                          >
                            <option value="All Flights">{tr.allFlights}</option>
                            <option value="Direct Flight Only (Nonstop)">{tr.directOnly}</option>
                            <option value="Up to 1 Stop">{tr.upToOneStop}</option>
                            <option value="Transit / Connecting Flights">{tr.transitOnly}</option>
                          </select>
                          <span className="ta-stops-chev" aria-hidden="true">
                            <DropdownChevron size={13} />
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Circular Collapse Icon Button */}
                    <button
                      type="button"
                      className={`ta-collapse-icon-btn${formBodyCollapsed ? " is-collapsed" : ""}`}
                      onClick={() => setFormBodyCollapsed((prev) => !prev)}
                      aria-label={isTh ? "ย่อแถบค้นหา" : isDe ? "Suchleiste einklappen" : "Collapse search form"}
                      title={isTh ? "ย่อแถบค้นหา" : isDe ? "Suchleiste einklappen" : "Collapse search form"}
                      aria-expanded={!formBodyCollapsed}
                    >
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <polyline points="18 15 12 9 6 15" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Card 2: Collapsible Single-Row Flight Search Form */}
                <div className={`ta-form-card${formBodyCollapsed ? " is-collapsed" : ""}`}>
                  <div className="ta-form-card-inner">
                    {/* Single Route Grid Row */}
                    <div className="ta-capsule-stack">
                      {rows.slice(0, 1).map((row) => {
                        const origHubs = getMacroHubs(row.origin, macros);
                        const destHubs = getMacroHubs(row.dest, macros);
                        const origPrim = primaryHubs[row.origin.toUpperCase()] || origHubs;
                        const destPrim = primaryHubs[row.dest.toUpperCase()] || destHubs;

                        const rowErrs = rowErrors.filter((e) => e.rowId === row.id);
                        const origErr = rowErrs.find((e) => e.field === "origin");
                        const destErr = rowErrs.find(
                          (e) => e.field === "dest" || e.field === "subAirports"
                        );
                        const depErr = rowErrs.find((e) => e.field === "depDate");
                        const retErr = rowErrs.find((e) => e.field === "retDate");

                        const origDisplay = getCatalogDisplayLabel(row.origin, catalog, lang);
                        const destDisplay = getCatalogDisplayLabel(row.dest, catalog, lang);

                        return (
                          <div key={row.id} className="ta-route-row-wrap">
                            <div
                              className={`ta-capsule-row ${
                                tripType === "Round-trip" ? "is-roundtrip" : "is-oneway"
                              } single-row${rowErrs.length > 0 ? " has-error" : ""}`}
                            >
                              {/* Origin Split Button Cell */}
                              <div
                                className={`ta-cap-cell orig-cell${origHubs.length > 0 ? " has-split" : ""}${
                                  origErr ? " cell-error" : ""
                                }`}
                              >
                                <div className="ta-split-left">
                                  <SmartAirportPicker
                                    instanceId={`orig_${row.id}_${lang}`}
                                    side="orig"
                                    lang={lang}
                                    label={tr.fromOrigin}
                                    placeholder={tr.originPlaceholder}
                                    selectedCode={row.origin}
                                    displayLabel={origDisplay}
                                    unmatchedText={row.originUnmatchedText}
                                    catalog={catalog}
                                    hasError={Boolean(origErr)}
                                    errorMsg={origErr ? (isTh ? origErr.messageTh : isDe ? (origErr.messageDe || origErr.messageEn) : origErr.messageEn) : ""}
                                    onSelect={(code) => handleSelectRowCode(row.id, "orig", code)}
                                    onUnmatchedChange={(txt) =>
                                      setRows((prev) =>
                                        prev.map((r) =>
                                          r.id === row.id ? { ...r, originUnmatchedText: txt } : r
                                        )
                                      )
                                    }
                                    onTypeEvent={(ev) =>
                                      trackSearchTypeEvent({ ...ev, inputSlot: "orig" })
                                    }
                                  />
                                </div>
                                {origHubs.length > 0 && (
                                  <div className="ta-split-right">
                                    <SubAirportPopover
                                      macroKey={row.origin}
                                      macroLabel={origDisplay}
                                      side="orig"
                                      allHubs={origHubs}
                                      primaryHubs={origPrim}
                                      selected={
                                        row.originSubAirports ??
                                        getDefaultSubAirports(row.origin, "orig", macros, primaryHubs)
                                      }
                                      airports={airports}
                                      variant="split"
                                      lang={lang}
                                      onChange={(next) =>
                                        setRows((prev) =>
                                          prev.map((r) =>
                                            r.id === row.id ? { ...r, originSubAirports: next } : r
                                          )
                                        )
                                      }
                                    />
                                  </div>
                                )}
                              </div>

                              {/* Swap SVG Button (Horizontal on Desktop, Circular Vertical on Mobile) */}
                              <div className="ta-cap-cell action-cell swap-cell">
                                <button
                                  type="button"
                                  className="ta-cap-icon-btn swap"
                                  title={tr.swapTooltip}
                                  aria-label={tr.swapTooltip}
                                  onClick={() => handleSwapRow(row.id)}
                                >
                                  <svg
                                    className="ta-swap-svg-desktop"
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.1"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                  >
                                    <path d="M16 3l4 4-4 4" />
                                    <path d="M20 7H4" />
                                    <path d="M8 21l-4-4 4-4" />
                                    <path d="M4 17h16" />
                                  </svg>
                                  <svg
                                    className="ta-swap-svg-mobile"
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.1"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                  >
                                    <path d="M7 16V4m0 0L3 8m4-4l4 4" />
                                    <path d="M17 8v12m0 0l4-4m-4 4l-4-4" />
                                  </svg>
                                </button>
                              </div>

                              {/* Dest Split Button Cell */}
                              <div
                                className={`ta-cap-cell dest-cell${destHubs.length > 0 ? " has-split" : ""}${
                                  destErr ? " cell-error" : ""
                                }`}
                              >
                                <div className="ta-split-left">
                                  <SmartAirportPicker
                                    instanceId={`dest_${row.id}_${lang}`}
                                    side="dest"
                                    lang={lang}
                                    label={tr.toDest}
                                    placeholder={tr.destPlaceholder}
                                    selectedCode={row.dest}
                                    displayLabel={destDisplay}
                                    unmatchedText={row.destUnmatchedText}
                                    catalog={catalog}
                                    hasError={Boolean(destErr)}
                                    errorMsg={destErr ? (isTh ? destErr.messageTh : isDe ? (destErr.messageDe || destErr.messageEn) : destErr.messageEn) : ""}
                                    onSelect={(code) => handleSelectRowCode(row.id, "dest", code)}
                                    onUnmatchedChange={(txt) =>
                                      setRows((prev) =>
                                        prev.map((r) =>
                                          r.id === row.id ? { ...r, destUnmatchedText: txt } : r
                                        )
                                      )
                                    }
                                    onTypeEvent={(ev) =>
                                      trackSearchTypeEvent({ ...ev, inputSlot: "dest" })
                                    }
                                  />
                                </div>
                                {destHubs.length > 0 && (
                                  <div className="ta-split-right">
                                    <SubAirportPopover
                                      macroKey={row.dest}
                                      macroLabel={destDisplay}
                                      side="dest"
                                      allHubs={destHubs}
                                      primaryHubs={destPrim}
                                      selected={
                                        row.destSubAirports ??
                                        getDefaultSubAirports(row.dest, "dest", macros, primaryHubs)
                                      }
                                      airports={airports}
                                      variant="split"
                                      lang={lang}
                                      onChange={(next) =>
                                        setRows((prev) =>
                                          prev.map((r) =>
                                            r.id === row.id ? { ...r, destSubAirports: next } : r
                                          )
                                        )
                                      }
                                    />
                                  </div>
                                )}
                              </div>

                              {/* Dep Date */}
                              <div
                                className={`ta-cap-cell date-cell${
                                  datePickerState.open &&
                                  datePickerState.rowId === row.id &&
                                  datePickerState.activeField === "dep"
                                    ? " is-picker-active"
                                    : ""
                                }${depErr ? " cell-error" : ""}`}
                              >
                                <button
                                  id={`dep-${row.id}`}
                                  type="button"
                                  data-ta-date-trigger="true"
                                  className="ta-date-trigger"
                                  aria-expanded={
                                    datePickerState.open &&
                                    datePickerState.rowId === row.id &&
                                    datePickerState.activeField === "dep"
                                  }
                                  onClick={() => {
                                    setDatePickerState((prev) =>
                                      prev.open && prev.rowId === row.id && prev.activeField === "dep"
                                        ? { ...prev, open: false }
                                        : { open: true, rowId: row.id, activeField: "dep" }
                                    );
                                  }}
                                >
                                  <div className="ta-date-trigger-top">
                                    <span className="ta-cap-label">{tr.depDate}</span>
                                    {plusDays > 0 && (
                                      <span className="ta-date-flex-badge">
                                        {formatFlexBadgeLabel(plusDays, lang)}
                                      </span>
                                    )}
                                  </div>
                                  <div className="ta-date-trigger-val">
                                    <span className="ta-date-range-text">
                                      {formatEstimatedDateRange(row.depDate, plusDays, lang)}
                                    </span>
                                    <svg
                                      className="ta-date-trigger-icon"
                                      width="14"
                                      height="14"
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="2"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      aria-hidden="true"
                                    >
                                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                                      <line x1="16" y1="2" x2="16" y2="6" />
                                      <line x1="8" y1="2" x2="8" y2="6" />
                                      <line x1="3" y1="10" x2="21" y2="10" />
                                    </svg>
                                  </div>
                                </button>
                                {depErr && (
                                  <div className="ta-cell-err-msg">
                                    {isTh ? depErr.messageTh : isDe ? (depErr.messageDe || depErr.messageEn) : depErr.messageEn}
                                  </div>
                                )}
                              </div>

                              {/* Dedicated Return Date Column */}
                              {tripType === "Round-trip" && (
                                <div
                                  className={`ta-cap-cell date-cell${
                                    datePickerState.open &&
                                    datePickerState.rowId === row.id &&
                                    datePickerState.activeField === "ret"
                                      ? " is-picker-active"
                                      : ""
                                  }${retErr ? " cell-error" : ""}`}
                                >
                                  <button
                                    id={`ret-${row.id}`}
                                    type="button"
                                    data-ta-date-trigger="true"
                                    className="ta-date-trigger"
                                    aria-expanded={
                                      datePickerState.open &&
                                      datePickerState.rowId === row.id &&
                                      datePickerState.activeField === "ret"
                                    }
                                    onClick={() => {
                                      setDatePickerState((prev) =>
                                        prev.open && prev.rowId === row.id && prev.activeField === "ret"
                                          ? { ...prev, open: false }
                                          : { open: true, rowId: row.id, activeField: "ret" }
                                      );
                                    }}
                                  >
                                    <div className="ta-date-trigger-top">
                                      <span className="ta-cap-label">{tr.retDate}</span>
                                      {plusDays > 0 && (
                                        <span className="ta-date-flex-badge">
                                          {formatFlexBadgeLabel(plusDays, lang)}
                                        </span>
                                      )}
                                    </div>
                                    <div className="ta-date-trigger-val">
                                      <span className="ta-date-range-text">
                                        {formatEstimatedDateRange(row.retDate, plusDays, lang)}
                                      </span>
                                      <svg
                                        className="ta-date-trigger-icon"
                                        width="14"
                                        height="14"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        aria-hidden="true"
                                      >
                                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                                        <line x1="16" y1="2" x2="16" y2="6" />
                                        <line x1="8" y1="2" x2="8" y2="6" />
                                        <line x1="3" y1="10" x2="21" y2="10" />
                                      </svg>
                                    </div>
                                  </button>
                                  {retErr && (
                                    <div className="ta-cell-err-msg">
                                      {isTh ? retErr.messageTh : isDe ? (retErr.messageDe || retErr.messageEn) : retErr.messageEn}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>

                            {datePickerState.open && datePickerState.rowId === row.id && (
                              <SmartDateRangePicker
                                open={datePickerState.open}
                                activeField={
                                  tripType === "Round-trip" ? datePickerState.activeField : "dep"
                                }
                                tripType={tripType}
                                depDate={row.depDate}
                                retDate={row.retDate}
                                minDate={todayBkk}
                                plusDays={plusDays}
                                lang={lang}
                                onChangeDates={(nextDep, nextRet) => {
                                  setRows((prev) =>
                                    prev.map((r) =>
                                      r.id === row.id
                                        ? { ...r, depDate: nextDep, retDate: nextRet }
                                        : r
                                    )
                                  );
                                }}
                                onChangePlusDays={(nextPlus) => {
                                  setPlusDays(nextPlus);
                                  trackEvent("filter_or_sort_change", {
                                    control: "plus_days",
                                    value: nextPlus,
                                  });
                                }}
                                onChangeActiveField={(field) =>
                                  setDatePickerState((prev) => ({
                                    ...prev,
                                    activeField: field,
                                  }))
                                }
                                onClose={() =>
                                  setDatePickerState((prev) => ({ ...prev, open: false }))
                                }
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Bottom Action Bar (Right-Aligned Action Cluster Only) */}
                    <div className="ta-bottombar">
                      <div className="ta-bottombar-cta-group">
                        <label className="ta-notify-toggle" title={tr.notifyHelp}>
                          <input
                            type="checkbox"
                            checked={notifyOnComplete}
                            onChange={(e) => setNotifyOnComplete(e.target.checked)}
                            style={{ accentColor: "#36CE66", width: 15, height: 15, cursor: "pointer" }}
                          />
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                            <BrandIcon name="bell_radar" size={16} color="#0a192f" accent="#36CE66" />
                            <span>{tr.notifyLabel}</span>
                          </span>
                        </label>

                        <span className="ta-ctrl-divider ta-bottombar-divider" aria-hidden="true" />

                        {failedResults.length > 0 && (
                          <button
                            type="button"
                            className="ta-retry-btn"
                            onClick={() => runSearch(failedResults.map((f) => f.route_uid))}
                          >
                            <BrandIcon name="sync" size={14} color="#0a192f" accent="#36CE66" />
                            <span>Retry ({failedResults.length})</span>
                          </button>
                        )}

                        <button
                          type="button"
                          className="ta-cta-btn"
                          disabled={isScanning}
                          onClick={() => runSearch()}
                        >
                          {tr.searchCta}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* ============================================================
          MAIN BODY
         ============================================================ */}
      <main className="ta-main-content">
        {/* Partner Trust Bar directly beneath Hero Search Card */}
        {!isScanning && !heroCompact && <PartnerTrustBar lang={lang} />}

        {/* Global Validation / Error Alert */}
        {globalError && (
          <div
            role="alert"
            style={{
              background: "#FEF2F2",
              border: "1px solid #FCA5A5",
              color: "#991B1B",
              borderRadius: 12,
              padding: "12px 16px",
              marginBottom: 16,
              fontSize: "0.9rem",
              fontWeight: 600,
            }}
          >
            ⚠️ {globalError}
          </div>
        )}

        {/* Live Scan Radar Card with Cancel */}
        {isScanning && (
          <section className="ta-radar-card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 9 }}>
                <span className="ta-radar-dot" />
                <span className="ta-scan-text-loader">{tr.searchingCta}</span>
              </div>
              <button
                type="button"
                onClick={() => abortCtrlRef.current?.abort()}
                style={{
                  background: "#FEF2F2",
                  color: "#B91C1C",
                  border: "1px solid #FCA5A5",
                  borderRadius: 8,
                  padding: "5px 12px",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                ✕ {tr.cancelScan}
              </button>
            </div>

            <div style={{ fontSize: "1.18rem", fontWeight: 800, color: "#0A192F" }}>
              ✈️ {scanProgress.activeText}
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.84rem", fontWeight: 700, color: "#0284C7" }}>
              <span>{isTh ? "ความคืบหน้ารวม" : isDe ? "Gesamtfortschritt" : "Overall Progress"}</span>
              <span
                style={{
                  background: "#0A192F",
                  color: "#FFFFFF",
                  padding: "3px 12px",
                  borderRadius: 999,
                  fontSize: "0.78rem",
                }}
              >
                {pct}% ({scanProgress.completed}/{scanProgress.total})
              </span>
            </div>

            <div className="ta-radar-track">
              <div className="ta-radar-fill" style={{ width: `${pct}%` }} />
            </div>

            {scanProgress.doneItems.length > 0 && (
              <div
                style={{
                  background: "#F8FAFC",
                  border: "1px solid #E2E8F0",
                  borderRadius: 10,
                  padding: "10px 14px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 4,
                  fontSize: "0.82rem",
                  fontWeight: 600,
                  color: "#059669",
                }}
              >
                {scanProgress.doneItems.map((line, i) => (
                  <div key={i}>✓ {line}</div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Empty Initial State (First Visit Prompt) */}
        {!isScanning && results.length === 0 && (
          <section
            style={{
              background: "#FFFFFF",
              border: "1px solid #E2E8F0",
              borderRadius: 16,
              padding: "26px 24px",
              textAlign: "center",
              boxShadow: "0 4px 16px rgba(10, 25, 47, 0.04)",
              marginBottom: 20,
            }}
          >
            <div
              style={{
                fontSize: "1.05rem",
                fontWeight: 700,
                color: "#0A192F",
                marginBottom: 6,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <BrandIcon name="globe_flight" size={21} color="#0A192F" accent="#36CE66" />
              <span>{tr.emptyInitialTip}</span>
            </div>
            <p style={{ fontSize: "0.86rem", color: "#64748B", margin: "0 0 16px" }}>
              {isTh
                ? "เปรียบเทียบหลายสนามบินในประเทศเดียวกัน • สแกนวันถูกสุดล่วงหน้า +3 วัน • เทียบราคาจองรวม vs แยกขา"
                : isDe
                  ? "Mehrere Flughäfen gleichzeitig vergleichen • ±3 Tage flexibles Preis-Radar • Hin-&-Rückflug vs. Einzeltickets"
                  : "Compare multiple airports simultaneously • +3 day forward flexible radar • Bundled vs separate leg savings"}
            </p>
            <div style={{ display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
              {getQuickTripPresets(lang, initialOrigin || getDefaultDeOriginForCountry(countryCode))
                .slice(0, 4)
                .map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyQuickPreset(p.origin, p.dest, "empty_state", p.id)}
                  style={{
                    background: "#F8FAFC",
                    border: "1.5px solid #CBD5E1",
                    borderRadius: 9999,
                    padding: "7px 14px",
                    fontSize: "0.82rem",
                    fontWeight: 700,
                    color: "#0A192F",
                    cursor: "pointer",
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Results Section */}
        {!isScanning && results.length > 0 && (
          <>
            {/* Provider Transparency Notice on Demo Mode */}
            {providerMode === "demo" && (
              <div
                style={{
                  background: "#F0FDF4",
                  border: "1px solid #BBF7D0",
                  color: "#166534",
                  borderRadius: 12,
                  padding: "10px 14px",
                  marginBottom: 12,
                  fontSize: "0.82rem",
                  fontWeight: 600,
                }}
              >
                🧪 {tr.demoBanner}
              </div>
            )}

            {/* Status Summary Banner */}
            <div
              style={{
                background: "#ECFDF5",
                border: "1px solid #A7F3D0",
                color: "#065F46",
                borderRadius: 12,
                padding: "10px 16px",
                marginBottom: 12,
                fontSize: "0.88rem",
                fontWeight: 600,
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 8,
              }}
            >
              <span>
                ✅{" "}
                {isTh
                  ? `ค้นหาเสร็จสมบูรณ์แล้ว (${validResults.length} จุดหมาย)`
                  : isDe
                    ? `Suche abgeschlossen (${validResults.length} Ziele)`
                    : `Search completed (${validResults.length} destinations)`}
              </span>
              <span style={{ fontSize: "0.78rem", opacity: 0.85 }}>
                {cacheHit ? "⚡ Edge Cache Hit" : `⏱ ${(durationMs / 1000).toFixed(2)}s`}
              </span>
            </div>

            {noDirectResults.length > 0 && (
              <div
                style={{
                  background: "#EFF6FF",
                  border: "1px solid #BFDBFE",
                  color: "#1E3A8A",
                  borderRadius: 12,
                  padding: "10px 16px",
                  marginBottom: 12,
                  fontSize: "0.86rem",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <BrandIcon name="info" size={16} color="#0284C7" accent="#38BDF8" />
                <span>
                  <strong>{tr.badgeNoDirect}:</strong>{" "}
                  <code>{noDirectResults.map((r) => r.dest_iata).join(", ")}</code>{" "}
                  {isTh
                    ? "ไม่มีเที่ยวบินตรงในวันที่เลือก"
                    : isDe
                      ? "hatte an diesen Daten keine Direktflüge"
                      : "had no nonstop flights on selected dates"}
                </span>
              </div>
            )}

            {/* 4 KPI Summary Cards */}
            {topHit ? (
              <>
                <section className="ta-kpi-grid">
                  <div className="ta-kpi-card">
                    <div className="ta-kpi-label">
                      <BrandIcon name="target_route" size={15} color="#0A192F" accent="#36CE66" />
                      <span>{tr.metricCheapestRoute}</span>
                    </div>
                    <div className="ta-kpi-value">
                      {topHit.origin} ➔ {topHit.city_name} ({topHit.dest_iata})
                    </div>
                  </div>

                  <div className="ta-kpi-card">
                    <div className="ta-kpi-label">
                      <BrandIcon name="price_tag" size={15} color="#0A192F" accent="#36CE66" />
                      <span>{tr.metricRefPrice}</span>
                    </div>
                    <div className="ta-kpi-value">
                      {formatPrice(topHit.reference_price, currency, lang, rates, topHit.currency || "THB")}
                    </div>
                  </div>

                  <div className="ta-kpi-card">
                    <div className="ta-kpi-label">
                      <BrandIcon name="passengers" size={15} color="#0A192F" accent="#36CE66" />
                      <span>
                        {tr.metricTotalPax} ({totalPax} {tr.paxUnit})
                      </span>
                    </div>
                    <div className="ta-kpi-value">
                      {formatPrice((topHit.reference_price || 0) * totalPax, currency, lang, rates, topHit.currency || "THB")}
                    </div>
                  </div>

                  <div className="ta-kpi-card">
                    <div className="ta-kpi-label">
                      <BrandIcon name="takeoff" size={15} color="#0A192F" accent="#36CE66" />
                      <span>{tr.metricAirline}</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                      {(() => {
                        const iata = resolveAirlineIata(topHit.airline_summary, airlineIataMap);
                        return (
                          <span
                            style={{
                              width: 24,
                              height: 24,
                              minWidth: 24,
                              borderRadius: 6,
                              border: "1px solid #E2E8F0",
                              background: "#FFFFFF",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: "0.62rem",
                              fontWeight: 800,
                              overflow: "hidden",
                            }}
                          >
                            {iata ? (
                              <img
                                src={`https://www.gstatic.com/flights/airline_logos/70px/${iata}.png`}
                                alt={topHit.airline_summary}
                                style={{ width: "100%", height: "100%", objectFit: "contain" }}
                              />
                            ) : (
                              "✈"
                            )}
                          </span>
                        );
                      })()}
                      <span
                        style={{
                          fontWeight: 800,
                          fontSize: "1.02rem",
                          color: "#0A192F",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                        title={cleanAirlineDisplay(topHit.airline_summary)}
                      >
                        {cleanAirlineDisplay(topHit.outbound_airline || topHit.airline_summary)}
                      </span>
                    </div>
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        marginTop: 5,
                        fontSize: "0.8rem",
                        fontWeight: 600,
                        color: "#475569",
                      }}
                    >
                      <BrandIcon name="clock" size={13} color="#64748B" accent="#36CE66" />
                      <span>
                        {topHit.trip_type === "Round-trip" && topHit.return_times
                          ? `${isTh ? "ไป" : isDe ? "Hin" : "Out"} ${formatFlightTime24h(topHit.outbound_times)} • ${
                              isTh ? "กลับ" : isDe ? "Rück" : "Ret"
                            } ${formatFlightTime24h(topHit.return_times)}`
                          : formatFlightTime24h(topHit.outbound_times || topHit.times_summary)}
                      </span>
                    </div>
                  </div>
                </section>

                {/* Honest Disclaimer */}
                <p style={{ fontSize: "0.77rem", color: "#64748B", margin: "0 0 14px" }}>
                  {tr.priceDisclaimer}
                </p>

                {/* 2-Column Destination Cards: Left = Rank #1 Hero, Right = Stacked Rank #2+ */}
                {filteredValid.length > 1 ? (
                  <section
                    ref={resultsCardsRef}
                    className="ta-cards-split"
                    style={{ scrollMarginTop: 14 }}
                  >
                    <BoardingPassCard
                      key={`${filteredValid[0].route_uid}_${filteredValid[0].share_code || 0}`}
                      item={filteredValid[0]}
                      rank={1}
                      topCardPriceThb={topHit?.reference_price ?? null}
                      secondCardPriceThb={secondPrice}
                      airports={airports}
                      adults={adults}
                      childrenCount={childrenCount}
                      currency={currency}
                      rates={rates}
                      lang={lang}
                      utmCampaign={utmRef.current.campaign}
                      onShareCard={handleShareSingleCard}
                    />
                    <div className="ta-cards-secondary-stack">
                      {filteredValid.slice(1).map((item, idx) => (
                        <BoardingPassCard
                          key={`${item.route_uid}_${item.share_code || idx + 1}`}
                          item={item}
                          rank={idx + 2}
                          topCardPriceThb={topHit?.reference_price ?? null}
                          secondCardPriceThb={secondPrice}
                          airports={airports}
                          adults={adults}
                          childrenCount={childrenCount}
                          currency={currency}
                          rates={rates}
                          lang={lang}
                          onShareCard={handleShareSingleCard}
                        />
                      ))}
                    </div>
                  </section>
                ) : (
                  <section
                    ref={resultsCardsRef}
                    className="ta-cards-grid"
                    style={{ scrollMarginTop: 14 }}
                  >
                    {filteredValid.map((item, idx) => (
                      <BoardingPassCard
                        key={`${item.route_uid}_${item.share_code || idx}`}
                        item={item}
                        rank={idx + 1}
                        topCardPriceThb={topHit?.reference_price ?? null}
                        secondCardPriceThb={secondPrice}
                        airports={airports}
                        adults={adults}
                        childrenCount={childrenCount}
                        currency={currency}
                        rates={rates}
                        lang={lang}
                        onShareCard={handleShareSingleCard}
                      />
                    ))}
                  </section>
                )}
              </>
            ) : (
              <div
                style={{
                  background: "#FFFBEB",
                  border: "1px solid #FDE68A",
                  color: "#92400E",
                  borderRadius: 12,
                  padding: "12px 16px",
                  marginBottom: 16,
                  fontWeight: 600,
                }}
              >
                ⚠️ {tr.emptyBudgetWarning}
              </div>
            )}

            {/* Safe In-Feed AdSense Slot */}
            <AdSlot />

            {/* Sorted Comparison Table (Disabled on both Desktop & Mobile) */}
            {false && (
            <section style={{ marginTop: 18 }}>
              <div className="ta-table-banner">
                <div style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: "1.06rem", fontWeight: 800 }}>
                  <BrandIcon name="table" size={18} color="#FFFFFF" accent="#36CE66" />
                  <span>{tr.tableTitle}</span>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: 16,
                  flexWrap: "wrap",
                  marginBottom: 12,
                  alignItems: "center",
                }}
              >
                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.82rem", fontWeight: 700 }}>
                  <span>{tr.sortByCol}</span>
                  <select
                    value={sortCol}
                    onChange={(e) => {
                      const nextSort = e.target.value as SortColKey;
                      setSortCol(nextSort);
                      trackEvent("filter_or_sort_change", {
                        control: "sort_col",
                        value: nextSort,
                      });
                    }}
                    style={{
                      background: "#FFFFFF",
                      border: "1px solid #CBD5E1",
                      borderRadius: 10,
                      padding: "8px 12px",
                      fontSize: "0.85rem",
                      fontWeight: 600,
                    }}
                  >
                    <option value="ref_price">{tr.metricRefPrice}</option>
                    <option value="total_price">
                      {tr.metricTotalPax} ({totalPax} {tr.paxUnit})
                    </option>
                    <option value="outbound">
                      {isTh ? "ขาไป" : "Outbound"} ({currency})
                    </option>
                    <option value="return">
                      {isTh ? "ขากลับ" : "Return"} ({currency})
                    </option>
                    <option value="dest_city">{tr.colDestCity}</option>
                    <option value="best_date">{tr.colBestDate}</option>
                  </select>
                </label>

                <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: "0.82rem", fontWeight: 700 }}>
                  <span>{tr.sortOrder}</span>
                  <div style={{ display: "flex", gap: 14 }}>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer", fontWeight: 600 }}>
                      <input
                        type="radio"
                        name="sortOrder"
                        checked={sortAsc}
                        onChange={() => {
                          setSortAsc(true);
                          trackEvent("filter_or_sort_change", {
                            control: "sort_order",
                            value: "asc",
                          });
                        }}
                      />
                      {tr.sortAsc}
                    </label>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer", fontWeight: 600 }}>
                      <input
                        type="radio"
                        name="sortOrder"
                        checked={!sortAsc}
                        onChange={() => {
                          setSortAsc(false);
                          trackEvent("filter_or_sort_change", {
                            control: "sort_order",
                            value: "desc",
                          });
                        }}
                      />
                      {tr.sortDesc}
                    </label>
                  </div>
                </div>
              </div>

              <div className="ta-table-wrap">
                <table className="ta-table">
                  <thead>
                    <tr>
                      <th>{tr.colRank}</th>
                      <th>{tr.colStatus}</th>
                      <th>{tr.colRoute}</th>
                      <th>{tr.colDestCity}</th>
                      <th>{tr.colBestDate}</th>
                      <th>{tr.colStops}</th>
                      <th>{tr.metricRefPrice}</th>
                      <th>
                        {tr.metricTotalPax} ({totalPax})
                      </th>
                      <th>
                        {isTh ? "ขาไป" : "Outbound"} ({currency})
                      </th>
                      <th>
                        {isTh ? "ขากลับ" : "Return"} ({currency})
                      </th>
                      <th>{tr.colAirline}</th>
                      <th>{isTh ? "จองตั๋ว" : "Book"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedTableValid.map((item, idx) => (
                      <tr key={item.route_uid}>
                        <td>
                          <strong>{idx + 1}</strong>
                        </td>
                        <td style={{ color: "#15803D", fontWeight: 700 }}>{tr.statusPriced}</td>
                        <td>
                          <strong>
                            {item.origin} ➔ {item.dest_iata}
                          </strong>
                        </td>
                        <td>
                          {item.city_name}, {item.country_name}
                        </td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          {item.ret_date ? `${item.dep_date} – ${item.ret_date}` : item.dep_date}
                        </td>
                        <td>{item.stops_count === 0 ? tr.badgeDirect : tr.badgeTransit}</td>
                        <td style={{ fontWeight: 700, color: "#059669" }}>
                          {formatPrice(item.reference_price, currency, lang, rates)}
                        </td>
                        <td style={{ fontWeight: 700 }}>
                          {formatPrice((item.reference_price || 0) * totalPax, currency, lang, rates)}
                        </td>
                        <td>{formatPrice(item.outbound_price, currency, lang, rates)}</td>
                        <td>
                          {item.trip_type === "Round-trip"
                            ? formatPrice(item.return_price, currency, lang, rates)
                            : "—"}
                        </td>
                        <td>{cleanAirlineDisplay(item.airline_summary)}</td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          <a
                            href={buildDealGoRedirectUrl({
                              item,
                              provider: "aviasales",
                              source: "table",
                              currency,
                              lang,
                              adults,
                              children: childrenCount,
                            })}
                            target="_blank"
                            rel="sponsored nofollow noopener noreferrer"
                            onClick={() =>
                              trackAffiliateClick({
                                provider: "aviasales",
                                placement: "table",
                                origin: item.origin,
                                destination: item.dest_iata,
                                tripType: item.trip_type,
                                airline: cleanAirlineDisplay(item.airline_summary),
                                rank: idx + 1,
                                priceThb: item.reference_price,
                                displayCurrency: currency,
                                shareCode: item.share_code,
                              })
                            }
                            style={{ color: "#0284C7", fontWeight: 700, textDecoration: "none" }}
                          >
                            Aviasales ↗
                          </a>
                        </td>
                      </tr>
                    ))}

                    {noDirectResults.concat(failedResults).map((item) => (
                      <tr key={item.route_uid} style={{ opacity: 0.72 }}>
                        <td>—</td>
                        <td>
                          {item.status === "No Direct Flight" ? tr.statusNoDirect : tr.statusFailed}
                        </td>
                        <td>
                          {item.origin} ➔ {item.dest_iata}
                        </td>
                        <td>
                          {item.city_name}, {item.country_name}
                        </td>
                        <td>{item.dep_date}</td>
                        <td>—</td>
                        <td>—</td>
                        <td>—</td>
                        <td>—</td>
                        <td>—</td>
                        <td>—</td>
                        <td>
                          <a
                            href={item.google_flights_url}
                            target="_blank"
                            rel="sponsored nofollow noopener noreferrer"
                            onClick={() =>
                              trackAffiliateClick({
                                provider: "google_flights",
                                placement: "table_fallback",
                                origin: item.origin,
                                destination: item.dest_iata,
                                tripType: item.trip_type,
                                displayCurrency: currency,
                                shareCode: item.share_code,
                              })
                            }
                            style={{ color: "#475569" }}
                          >
                            Google Flights ↗
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            )}
          </>
        )}

        {/* SEO Popular Route Guides Directory (Live Market & Scan Averages) */}
        <section
          style={{
            marginTop: 32,
            background: "#FFFFFF",
            border: "1px solid #E2E8F0",
            borderRadius: 16,
            padding: "20px 22px",
          }}
        >
          {(() => {
            const hasLivePrices = routeGuides.some((g) => g.priceSource !== "static");
            const latestUpdatedAt = routeGuides.find((g) => g.updatedAt)?.updatedAt || null;
            const updatedAgo = latestUpdatedAt ? formatTimeAgo(latestUpdatedAt, lang) : "";
            return (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  flexWrap: "wrap",
                  gap: 10,
                  marginBottom: 14,
                }}
              >
                <div>
                  <h2
                    style={{
                      margin: "0 0 6px",
                      fontSize: "1.05rem",
                      fontWeight: 800,
                      color: "#0A192F",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <BrandIcon name="radar_plane_light" size={21} color="#0A192F" accent="#36CE66" />
                    <span>
                      {isTh
                        ? "เส้นทางยอดนิยมและคู่มือเช็กราคาตั๋วเครื่องบิน"
                        : isDe
                          ? "Beliebte Flugrouten & Preis-Guides (DACH → Asien)"
                          : "Popular Flight Price Guides from Thailand"}
                    </span>
                  </h2>
                  <p style={{ margin: 0, fontSize: "0.84rem", color: "#64748B" }}>
                    {hasLivePrices
                      ? isTh
                        ? "อัปเดตราคาเฉลี่ยและดีลต่ำสุดจากเรดาร์ตลาดจริง ช่วงเดือนที่ควรจอง และเทคนิคเลือกสนามบิน"
                        : isDe
                          ? "Live-Durchschnittspreise & Bestpreise für Hin- und Rückflug, beste Reisezeit und Flughafen-Tipps."
                          : "Live market round-trip averages & lowest seen deals, best booking months, and multi-airport tips."
                      : isTh
                        ? "ข้อมูลสถิติราคาตั๋วเฉลี่ย ช่วงเดือนที่ควรจอง และเทคนิคเลือกสนามบินให้คุ้มที่สุด"
                        : isDe
                          ? "Historische Durchschnittspreise, beste Buchungsmonate und Multi-Airport-Strategien."
                          : "Historical average fares, best booking months, and multi-airport tips."}
                  </p>
                </div>
                {hasLivePrices && (
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "4px 10px",
                      borderRadius: 9999,
                      background: "#ECFDF5",
                      border: "1px solid #A7F3D0",
                      color: "#047857",
                      fontSize: "0.73rem",
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                    }}
                  >
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: "50%",
                        background: "#10B981",
                        display: "inline-block",
                      }}
                    />
                    {isTh
                      ? `เรดาร์ราคาจริง • อัปเดต${updatedAgo ? ` ${updatedAgo}` : "ล่าสุด"}`
                      : isDe
                        ? `Live-Radar${updatedAgo ? ` • ${updatedAgo}` : ""}`
                        : `Live Radar${updatedAgo ? ` • ${updatedAgo}` : ""}`}
                  </span>
                )}
              </div>
            );
          })()}
          <div className="ta-pop-routes-desktop">
            {(popularRoutesExpanded ? sortedRouteGuides : sortedRouteGuides.slice(0, 7)).map((g) => {
              const guidePath =
                isTh ? `/flights/${g.slug}` : isDe ? `/de/flights/${g.slug}` : `/en/flights/${g.slug}`;
              const guideCurr: CurrencyCode = g.currency || "THB";
              const monthHint = formatCompactMonthHint(g.sampleDepDate, lang);
              return (
                <Link
                  key={g.slug}
                  href={guidePath}
                  className="ta-pop-route-card"
                  onClick={() =>
                    trackSeoCtaClick({
                      sourceType: "home_directory",
                      targetPath: guidePath,
                      origin: g.origin,
                      destination: g.destCode,
                      slug: g.slug,
                    })
                  }
                >
                  <strong className="ta-pop-route-title">
                    {getLocalizedRouteTitle(g, lang)}
                  </strong>
                  <span className="ta-pop-route-avg">
                    {isTh ? "ไป-กลับเฉลี่ย ~" : isDe ? "Ø Hin & Rück ~" : "Avg RT ~"}
                    {formatPrice(g.avgRoundTripThb, currency, lang, rates, guideCurr)}
                  </span>
                  {typeof g.minRoundTripThb === "number" && g.minRoundTripThb > 0 && (
                    <span className="ta-pop-route-low">
                      {isTh ? "ต่ำสุดที่พบ ~" : isDe ? "Bestpreis ~" : "Lowest seen ~"}
                      {formatPrice(g.minRoundTripThb, currency, lang, rates, guideCurr)}
                      {g.sampleDestIata || monthHint
                        ? ` • ${[g.sampleDestIata, monthHint].filter(Boolean).join(" ")}`
                        : ""}
                    </span>
                  )}
                </Link>
              );
            })}
            {sortedRouteGuides.length > 7 && (
              <button
                type="button"
                className="ta-pop-route-mint-card"
                onClick={() => setPopularRoutesExpanded((prev) => !prev)}
                aria-expanded={popularRoutesExpanded}
              >
                <span className="ta-pop-route-mint-icon" aria-hidden="true">
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {popularRoutesExpanded ? (
                      <polyline points="18 15 12 9 6 15" />
                    ) : (
                      <>
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 8v8" />
                        <path d="M8 12h8" />
                      </>
                    )}
                  </svg>
                </span>
                <strong className="ta-pop-route-mint-title">
                  {popularRoutesExpanded
                    ? isTh
                      ? "ย่อเส้นทาง"
                      : isDe
                        ? "Weniger"
                        : "Show less"
                    : isTh
                      ? "ดูเส้นทางยอดนิยมทั้งหมด"
                      : isDe
                        ? "Alle Routen ansehen"
                        : "View All Popular Routes"}
                </strong>
                <span className="ta-pop-route-mint-sub">
                  {popularRoutesExpanded
                    ? isTh
                      ? "แสดงเฉพาะ 7 เส้นทางแนะนำ"
                      : isDe
                        ? "Nur Top-7 anzeigen"
                        : "Show top 7 routes"
                    : isTh
                      ? `ดูทั้งหมด ${sortedRouteGuides.length} เส้นทาง`
                      : isDe
                        ? `Alle ${sortedRouteGuides.length} Routen entdecken`
                        : `Explore all ${sortedRouteGuides.length} routes`}
                </span>
              </button>
            )}
          </div>

          <div className="ta-pop-routes-mobile">
            {(popularRoutesExpanded ? sortedRouteGuides : sortedRouteGuides.slice(0, 6)).map((g) => {
              const guidePath =
                isTh ? `/flights/${g.slug}` : isDe ? `/de/flights/${g.slug}` : `/en/flights/${g.slug}`;
              const guideCurr: CurrencyCode = g.currency || "THB";
              const monthHint = formatCompactMonthHint(g.sampleDepDate, lang);
              return (
                <Link
                  key={g.slug}
                  href={guidePath}
                  className="ta-pop-route-row-mobile"
                  onClick={() =>
                    trackSeoCtaClick({
                      sourceType: "home_directory",
                      targetPath: guidePath,
                      origin: g.origin,
                      destination: g.destCode,
                      slug: g.slug,
                    })
                  }
                >
                  <div className="ta-pop-route-row-left">
                    <strong className="ta-pop-route-title">
                      {getLocalizedRouteTitle(g, lang)}
                    </strong>
                    <span className="ta-pop-route-low">
                      {typeof g.minRoundTripThb === "number" && g.minRoundTripThb > 0
                        ? `${isTh ? "ต่ำสุด ~" : isDe ? "Ab ~" : "Low ~"}${formatPrice(
                            g.minRoundTripThb,
                            currency,
                            lang,
                            rates,
                            guideCurr
                          )}${
                            g.sampleDestIata || monthHint
                              ? ` • ${[g.sampleDestIata, monthHint].filter(Boolean).join(" ")}`
                              : ""
                          }`
                        : g.origin}
                    </span>
                  </div>
                  <div className="ta-pop-route-row-right">
                    <span className="ta-pop-route-avg">
                      ~{formatPrice(g.avgRoundTripThb, currency, lang, rates, guideCurr)}
                    </span>
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#64748B"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </div>
                </Link>
              );
            })}
            {sortedRouteGuides.length > 6 && (
              <button
                type="button"
                className="ta-pop-route-mobile-btn"
                onClick={() => setPopularRoutesExpanded((prev) => !prev)}
                aria-expanded={popularRoutesExpanded}
              >
                <span>
                  {popularRoutesExpanded
                    ? isTh
                      ? "ย่อเส้นทาง"
                      : isDe
                        ? "Weniger"
                        : "Show less"
                    : isTh
                      ? `ดูเส้นทางยอดนิยมทั้งหมด (${sortedRouteGuides.length})`
                      : isDe
                        ? `Alle Routen ansehen (${sortedRouteGuides.length})`
                        : `View All Popular Routes (${sortedRouteGuides.length})`}
                </span>
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  {popularRoutesExpanded ? (
                    <polyline points="18 15 12 9 6 15" />
                  ) : (
                    <polyline points="6 9 12 15 18 9" />
                  )}
                </svg>
              </button>
            )}
          </div>
        </section>

        <TravelGearSection
          lang={lang}
          placement="home"
          contextDestCode={
            results.find((r) => r.status === "OK")?.dest_iata ||
            rows[0]?.dest ||
            initialDest ||
            undefined
          }
          currency={currency}
          rates={rates}
        />

        <EmailSubscribeWidget sourcePage="home" defaultRegion="all" locale={lang} />

        <HomepageFaqSection lang={lang} />

        {/* Compliance Footer (Required for AdSense & Travelpayouts Approval) */}
        <SiteFooter lang={lang} />
      </main>

      {/* ============================================================
          FLOATING STICKY BOTTOM SHARE BAR (Option 1)
         ============================================================ */}
      {selectedShareItems.length > 0 && (
        <div className="ta-sticky-bar">
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="#FBBF24"
              aria-hidden="true"
              style={{ flexShrink: 0 }}
            >
              <path d="M12 2.5 14.9 8.4l6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5L2.6 9.3l6.5-.9L12 2.5Z" />
            </svg>
            <span style={{ fontSize: "0.88rem", fontWeight: 600, color: "#E2E8F0" }}>
              {tr.lowestFrom}{" "}
              <strong style={{ color: "#36CE66", fontWeight: 800 }}>
                {formatPrice(
                  Math.min(
                    ...selectedShareItems.map(
                      (i) =>
                        convertCurrency(i.reference_price, i.currency || "THB", currency, rates) ??
                        999999
                    )
                  ),
                  currency,
                  lang,
                  rates,
                  currency
                )}
              </strong>{" "}
              {tr.perPaxShort}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="ta-btn-white-outline"
              onClick={handleShareSummary}
            >
              <BrandIcon name="share" size={14} color="#0A192F" accent="#36CE66" />
              <span>{tr.shareBtn}</span>
            </button>

            <a
              className="ta-btn-line"
              href={`https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(topLineShareUrl)}&text=${encodeURIComponent(lineSummaryText)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                trackShareDeal({
                  method: "line_summary",
                  itemsCount: selectedShareItems.length,
                })
              }
            >
              <BrandIcon name="line_chat" size={16} color="#FFFFFF" accent="#FFFFFF" />
              <span>{tr.shareLine}</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
