"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getCatalogDisplayLabel, scoreCatalogItem } from "@/lib/catalog";
import type { CatalogItem, LangCode } from "@/lib/types";

interface SmartAirportPickerProps {
  instanceId: string;
  side: "orig" | "dest";
  lang: LangCode;
  label: string;
  placeholder: string;
  selectedCode: string;
  displayLabel: string;
  unmatchedText?: string;
  catalog: CatalogItem[];
  hasError?: boolean;
  errorMsg?: string;
  onSelect: (code: string) => void;
  onUnmatchedChange: (text: string) => void;
  onTypeEvent?: (ev: {
    eventType: "type_query" | "zero_match" | "select_item";
    rawQuery: string;
    matchedCount: number;
    selectedCode?: string;
    selectedLabel?: string;
  }) => void;
}

export function SmartAirportPicker({
  instanceId,
  side,
  lang,
  label,
  placeholder,
  selectedCode,
  displayLabel,
  unmatchedText = "",
  catalog,
  hasError = false,
  errorMsg = "",
  onSelect,
  onUnmatchedChange,
  onTypeEvent,
}: SmartAirportPickerProps) {
  const isTh = lang === "th";
  const isDe = lang === "de";
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const desktopPortalRef = useRef<HTMLDivElement>(null);
  const desktopSearchInputRef = useRef<HTMLInputElement>(null);
  const lastTrackedQueryRef = useRef<string>("");
  const justCommittedRef = useRef<boolean>(false);
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onTypeEventRef = useRef(onTypeEvent);
  onTypeEventRef.current = onTypeEvent;

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [inputText, setInputText] = useState(unmatchedText || displayLabel);
  const [activeIdx, setActiveIdx] = useState(0);
  const [portalPos, setPortalPos] = useState({ left: 0, top: 0, width: 420 });
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setMounted(true);
    const mq = window.matchMedia("(max-width: 859px)");
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Sync displayLabel when parent swaps/selects or switches language
  useEffect(() => {
    if (!isOpen) {
      setInputText(unmatchedText || displayLabel);
    }
  }, [displayLabel, unmatchedText, isOpen]);

  const { topCountries, topOthers, flatItems } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const countries: Array<{ item: CatalogItem; sc: number }> = [];
    const others: Array<{ item: CatalogItem; sc: number }> = [];

    for (let i = 0; i < catalog.length; i++) {
      const it = catalog[i];
      const sc = scoreCatalogItem(it, q, side);
      if (sc <= 0) continue;
      if (it.kind === "country" || it.kind === "origin_bkk") {
        countries.push({ item: it, sc });
      } else {
        others.push({ item: it, sc });
      }
    }

    countries.sort((a, b) => b.sc - a.sc);
    others.sort((a, b) => b.sc - a.sc);

    const cSlice = countries.slice(0, q ? 4 : 6).map((x) => x.item);
    const oSlice = others.slice(0, q ? 12 : 8).map((x) => x.item);
    return {
      topCountries: cSlice,
      topOthers: oSlice,
      flatItems: [...cSlice, ...oSlice],
    };
  }, [catalog, query, side]);

  const updatePosition = () => {
    const el = wrapRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth || 1200;
    const vh = window.innerHeight || 800;
    const w = Math.min(Math.max(415, Math.round(r.width + 20)), vw - 24);
    let left = r.left - 4;
    if (left + w > vw - 12) left = Math.max(12, vw - w - 12);
    let top = r.bottom + 8;
    if (top + 380 > vh - 12 && r.top > 380) {
      top = Math.max(12, r.top - 388);
    }
    setPortalPos({ left, top, width: w });
  };

  useEffect(() => {
    if (!isOpen) return;
    if (isMobile) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      const focusTimer = setTimeout(() => {
        mobileInputRef.current?.focus();
      }, 30);
      return () => {
        clearTimeout(focusTimer);
        document.body.style.overflow = prevOverflow;
      };
    }
    updatePosition();
    const onMove = () => updatePosition();
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    const onDocMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        desktopPortalRef.current &&
        !desktopPortalRef.current.contains(target) &&
        wrapRef.current &&
        !wrapRef.current.contains(target)
      ) {
        closeAndCheckUnmatched();
      }
    };
    document.addEventListener("mousedown", onDocMouseDown);
    return () => {
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
      document.removeEventListener("mousedown", onDocMouseDown);
    };
  }, [isOpen, isMobile]);

  // Debounced typeahead analytics tracking (captures meaningful queries and 0-match misses)
  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    const matchCount = flatItems.length;
    const timer = setTimeout(() => {
      const key = `${side}:${trimmed.toLowerCase()}:${matchCount}`;
      if (lastTrackedQueryRef.current === key) return;
      lastTrackedQueryRef.current = key;
      onTypeEventRef.current?.({
        eventType: matchCount === 0 ? "zero_match" : "type_query",
        rawQuery: trimmed,
        matchedCount: matchCount,
      });
    }, 700);
    return () => clearTimeout(timer);
  }, [isOpen, query, flatItems.length, side]);

  const openDropdown = (selectAll = true) => {
    justCommittedRef.current = false;
    if (blurTimerRef.current) {
      clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    setIsOpen(true);
    setActiveIdx(0);
    setQuery(unmatchedText || "");
    if (selectAll && inputRef.current && inputText) {
      setTimeout(() => {
        try {
          inputRef.current?.select();
        } catch {
          // ignore
        }
      }, 0);
    }
  };

  const commitItem = (item: CatalogItem) => {
    const nextLbl = isDe
      ? getCatalogDisplayLabel(item.code, catalog, "de") || item.en_sel
      : isTh
        ? item.th_sel
        : item.en_sel;
    justCommittedRef.current = true;
    if (blurTimerRef.current) {
      clearTimeout(blurTimerRef.current);
      blurTimerRef.current = null;
    }
    onTypeEventRef.current?.({
      eventType: "select_item",
      rawQuery: query.trim(),
      matchedCount: flatItems.length,
      selectedCode: item.code,
      selectedLabel: nextLbl,
    });
    setInputText(nextLbl);
    setQuery("");
    setIsOpen(false);
    onUnmatchedChange("");
    onSelect(item.code);
    inputRef.current?.blur();
  };

  const closeAndCheckUnmatched = () => {
    setIsOpen(false);
    const trimmed = inputText.trim();
    if (!trimmed) {
      // Revert blank to previous selected if origin; clear unmatched if empty dest
      if (selectedCode && displayLabel) {
        setInputText(displayLabel);
      }
      onUnmatchedChange("");
      return;
    }
    if (trimmed === displayLabel) {
      onUnmatchedChange("");
      return;
    }
    // Check if user typed an exact 3-letter IATA code
    const exactMatch = catalog.find(
      (it) =>
        it.code.toUpperCase() === trimmed.toUpperCase() ||
        it.badge.toUpperCase() === trimmed.toUpperCase() ||
        it.th_sel === trimmed ||
        it.en_sel === trimmed
    );
    if (exactMatch) {
      commitItem(exactMatch);
      return;
    }
    // Preserve unmatched text so validation catches typos (e.g. "Tokyyo") instead of silently scanning old country!
    onUnmatchedChange(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen) {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        e.preventDefault();
        openDropdown(false);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (flatItems.length > 0) {
        setActiveIdx((prev) => (prev + 1) % flatItems.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (flatItems.length > 0) {
        setActiveIdx((prev) => (prev - 1 + flatItems.length) % flatItems.length);
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      const picked = flatItems[activeIdx];
      if (picked) {
        commitItem(picked);
      } else {
        closeAndCheckUnmatched();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
      setInputText(displayLabel);
      setQuery("");
      onUnmatchedChange("");
      inputRef.current?.blur();
    }
  };

  const accentDest = side === "dest" && Boolean(selectedCode) && !unmatchedText;

  return (
    <div className="ot-sp-root" id={`picker-${instanceId}`}>
      <div className="ta-cap-label">{label}</div>
      <div
        ref={wrapRef}
        className={`ot-sp-input-wrap${isOpen ? " is-open" : ""}`}
      >
        <input
          ref={inputRef}
          className={`ot-sp-input${accentDest ? " is-dest-accent" : ""}`}
          type="text"
          readOnly={isMobile}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          value={inputText}
          aria-label={label}
          onFocus={() => {
            if (isMobile) return;
            openDropdown(true);
          }}
          onClick={() => {
            if (isMobile) {
              openDropdown(false);
              return;
            }
            if (!isOpen) openDropdown(true);
          }}
          onChange={(e) => {
            if (isMobile) return;
            justCommittedRef.current = false;
            const val = e.target.value;
            setInputText(val);
            setQuery(val);
            setActiveIdx(0);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (isMobile) return;
            blurTimerRef.current = setTimeout(() => {
              if (justCommittedRef.current) {
                justCommittedRef.current = false;
                return;
              }
              const activeEl = document.activeElement;
              if (
                activeEl !== inputRef.current &&
                (!desktopPortalRef.current || !desktopPortalRef.current.contains(activeEl))
              ) {
                closeAndCheckUnmatched();
              }
            }, 140);
          }}
        />
        {!isMobile && isOpen && inputText.trim().length > 0 && (
          <button
            type="button"
            className="ot-sp-clear"
            tabIndex={-1}
            aria-label="Clear"
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setInputText("");
              setQuery("");
              setActiveIdx(0);
              onUnmatchedChange("");
              inputRef.current?.focus();
            }}
          >
            ✕
          </button>
        )}
        <span
          className="ot-sp-chev"
          aria-hidden="true"
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (isOpen) {
              closeAndCheckUnmatched();
              inputRef.current?.blur();
            } else {
              inputRef.current?.focus();
            }
          }}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </span>
      </div>

      {hasError && errorMsg && <div className="ta-cell-err-msg">{errorMsg}</div>}

      {mounted &&
        isOpen &&
        isMobile &&
        createPortal(
          <div
            className="ta-mobile-modal"
            role="dialog"
            aria-modal="true"
            aria-label={
              isTh
                ? side === "orig"
                  ? "เลือกเมืองต้นทาง"
                  : "เลือกเมืองปลายทาง"
                : isDe
                  ? side === "orig"
                    ? "Abflug wählen"
                    : "Reiseziel wählen"
                  : side === "orig"
                    ? "Select Origin City"
                    : "Select Destination City"
            }
          >
            <div className="ta-mobile-modal-header">
              <div className="ta-mobile-modal-title-group">
                <h2 className="ta-mobile-modal-title">
                  {isTh
                    ? side === "orig"
                      ? "เลือกเมืองต้นทาง"
                      : "เลือกเมืองปลายทาง"
                    : isDe
                      ? side === "orig"
                        ? "Abflugort wählen"
                        : "Zielort wählen"
                      : side === "orig"
                        ? "Select Origin"
                        : "Select Destination"}
                </h2>
              </div>
              <button
                type="button"
                className="ta-mobile-modal-close"
                aria-label={isTh ? "ปิด" : isDe ? "Schließen" : "Close"}
                onClick={() => {
                  setIsOpen(false);
                  setQuery("");
                  setInputText(unmatchedText || displayLabel);
                }}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="ta-mobile-modal-search-wrap">
              <div className="ta-mobile-pill-search">
                <span className="ta-mobile-pill-search-icon" aria-hidden="true">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                </span>
                <input
                  ref={mobileInputRef}
                  type="text"
                  className="ta-mobile-pill-search-input"
                  autoComplete="off"
                  spellCheck={false}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActiveIdx(0);
                  }}
                  placeholder={placeholder}
                  aria-label={
                    isTh
                      ? side === "orig"
                        ? "ค้นหาเมืองต้นทาง"
                        : "ค้นหาเมืองปลายทาง"
                      : isDe
                        ? "Stadt oder Flughafen suchen"
                        : "Search city or airport"
                  }
                />
                {query.length > 0 && (
                  <button
                    type="button"
                    className="ta-mobile-pill-search-clear"
                    aria-label={isTh ? "ล้างข้อความ" : isDe ? "Suche leeren" : "Clear search"}
                    onClick={() => {
                      setQuery("");
                      setActiveIdx(0);
                      mobileInputRef.current?.focus();
                    }}
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                )}
              </div>
            </div>

            <div className="ta-mobile-modal-body">
              {flatItems.length === 0 ? (
                <div
                  style={{
                    padding: "28px 16px",
                    textAlign: "center",
                    color: "#94A3B8",
                    fontSize: "0.86rem",
                  }}
                >
                  {isTh
                    ? "ไม่พบประเทศหรือสนามบินที่ค้นหา ลองพิมพ์ชื่อภาษาไทย อังกฤษ หรือรหัส IATA"
                    : isDe
                      ? "Keine passenden Länder oder Flughäfen gefunden"
                      : "No matching countries or airports found"}
                </div>
              ) : (
                <>
                  {topCountries.length > 0 && (
                    <>
                      <div className="ot-sp-sec">
                        {isTh ? "ประเทศ (ทุกสนามบิน)" : isDe ? "Länder (Alle Flughäfen)" : "Countries (All Airports)"}
                      </div>
                      {topCountries.map((it, i) => {
                        const title = isTh ? it.th_title : it.en_title;
                        const sub = isTh ? it.th_sub : it.en_sub;
                        return (
                          <div
                            key={`mob-${it.code}-${i}`}
                            className={`ot-sp-row${it.code === selectedCode ? " active" : ""}`}
                            onClick={() => commitItem(it)}
                          >
                            <span className={`ot-sp-badge ${it.kind}`}>{it.badge}</span>
                            <div className="ot-sp-info">
                              <div className="ot-sp-title">{title}</div>
                              <div className="ot-sp-sub">{sub}</div>
                            </div>
                            <span className="ot-sp-tag country">
                              {isTh ? "ทุกสนามบิน" : isDe ? "Alle" : "All Airports"}
                            </span>
                          </div>
                        );
                      })}
                    </>
                  )}

                  {topOthers.length > 0 && (
                    <>
                      <div className="ot-sp-sec">
                        {isTh ? "สนามบินและเมืองยอดนิยม" : isDe ? "Städte & Flughäfen" : "Cities & Airports"}
                      </div>
                      {topOthers.map((it, j) => {
                        const title = isTh ? it.th_title : it.en_title;
                        const sub = isTh ? it.th_sub : it.en_sub;
                        return (
                          <div
                            key={`mob-${it.code}-other-${j}`}
                            className={`ot-sp-row${it.code === selectedCode ? " active" : ""}`}
                            onClick={() => commitItem(it)}
                          >
                            <span className={`ot-sp-badge ${it.kind}`}>{it.badge}</span>
                            <div className="ot-sp-info">
                              <div className="ot-sp-title">{title}</div>
                              <div className="ot-sp-sub">{sub}</div>
                            </div>
                            {it.kind === "metro" && (
                              <span className="ot-sp-tag metro">
                                {isTh ? "เมือง" : isDe ? "Region" : "Metro"}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </>
                  )}
                </>
              )}
            </div>
          </div>,
          document.body
        )}

      {mounted &&
        isOpen &&
        !isMobile &&
        createPortal(
          <div
            ref={desktopPortalRef}
            className="ot-sp-portal"
            style={{
              left: portalPos.left,
              top: portalPos.top,
              width: portalPos.width,
            }}
          >
            <div className="ot-sp-phead">
              {query.trim() ? (
                <>
                  <span className="ot-sp-qchip">
                    {isTh ? `พิมพ์: ${query.trim()}` : isDe ? `Suche: ${query.trim()}` : `Search: ${query.trim()}`}
                  </span>
                  <span className="ot-sp-pmeta">
                    {isTh
                      ? `พบ ${flatItems.length} รายการที่ตรงกัน`
                      : isDe
                        ? `${flatItems.length} Treffer`
                        : `${flatItems.length} matches found`}
                  </span>
                </>
              ) : (
                <span className="ot-sp-pmeta" style={{ fontWeight: 700, color: "#334155" }}>
                  {isTh
                    ? side === "orig"
                      ? "สนามบินต้นทางยอดนิยม"
                      : "ประเทศและจุดหมายยอดนิยม (พิมพ์ไทยหรืออังกฤษได้)"
                    : isDe
                      ? side === "orig"
                        ? "Beliebte Abflughäfen"
                        : "Beliebte Länder & Reiseziele"
                      : side === "orig"
                        ? "Popular Origins"
                        : "Popular Countries & Destinations"}
                </span>
              )}
            </div>

            <div className="ta-desktop-portal-search-wrap">
              <div className="ta-mobile-pill-search">
                <span className="ta-mobile-pill-search-icon" aria-hidden="true">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                </span>
                <input
                  ref={desktopSearchInputRef}
                  type="text"
                  className="ta-mobile-pill-search-input"
                  autoComplete="off"
                  spellCheck={false}
                  value={query}
                  onChange={(e) => {
                    const val = e.target.value;
                    justCommittedRef.current = false;
                    setInputText(val);
                    setQuery(val);
                    setActiveIdx(0);
                    if (!val.trim()) onUnmatchedChange("");
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={placeholder}
                  aria-label={label}
                />
                {query.length > 0 && (
                  <button
                    type="button"
                    className="ta-mobile-pill-search-clear"
                    aria-label={isTh ? "ล้างข้อความ" : "Clear search"}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setInputText("");
                      setQuery("");
                      setActiveIdx(0);
                      onUnmatchedChange("");
                      desktopSearchInputRef.current?.focus();
                    }}
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                )}
              </div>
            </div>

            <div className="ot-sp-list">
              {flatItems.length === 0 ? (
                <div
                  style={{
                    padding: "24px 16px",
                    textAlign: "center",
                    color: "#94A3B8",
                    fontSize: "0.84rem",
                  }}
                >
                  {isTh
                    ? "ไม่พบประเทศหรือสนามบินที่ค้นหา ลองพิมพ์ชื่อภาษาไทย อังกฤษ หรือรหัส IATA"
                    : isDe
                      ? "Keine passenden Länder oder Flughäfen gefunden"
                      : "No matching countries or airports found"}
                </div>
              ) : (
                <>
                  {topCountries.length > 0 && (
                    <>
                      <div className="ot-sp-sec">
                        {isTh ? "ประเทศ (ทุกสนามบิน)" : isDe ? "Länder (Alle Flughäfen)" : "Countries (All Airports)"}
                      </div>
                      {topCountries.map((it, i) => {
                        const title = isTh ? it.th_title : it.en_title;
                        const sub = isTh ? it.th_sub : it.en_sub;
                        return (
                          <div
                            key={`${it.code}-${i}`}
                            className={`ot-sp-row${i === activeIdx ? " active" : ""}`}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              commitItem(it);
                            }}
                            onMouseEnter={() => setActiveIdx(i)}
                          >
                            <span className={`ot-sp-badge ${it.kind}`}>{it.badge}</span>
                            <div className="ot-sp-info">
                              <div className="ot-sp-title">{title}</div>
                              <div className="ot-sp-sub">{sub}</div>
                            </div>
                            <span className="ot-sp-tag country">
                              {isTh ? "ทุกสนามบิน" : isDe ? "Alle" : "All Airports"}
                            </span>
                          </div>
                        );
                      })}
                    </>
                  )}

                  {topOthers.length > 0 && (
                    <>
                      <div className="ot-sp-sec">
                        {isTh ? "สนามบินและเมืองยอดนิยม" : isDe ? "Städte & Flughäfen" : "Cities & Airports"}
                      </div>
                      {topOthers.map((it, j) => {
                        const flatIndex = topCountries.length + j;
                        const title = isTh ? it.th_title : it.en_title;
                        const sub = isTh ? it.th_sub : it.en_sub;
                        return (
                          <div
                            key={`${it.code}-${flatIndex}`}
                            className={`ot-sp-row${flatIndex === activeIdx ? " active" : ""}`}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              commitItem(it);
                            }}
                            onMouseEnter={() => setActiveIdx(flatIndex)}
                          >
                            <span className={`ot-sp-badge ${it.kind}`}>{it.badge}</span>
                            <div className="ot-sp-info">
                              <div className="ot-sp-title">{title}</div>
                              <div className="ot-sp-sub">{sub}</div>
                            </div>
                            {it.kind === "metro" && (
                              <span className="ot-sp-tag metro">
                                {isTh ? "เมือง" : isDe ? "Region" : "Metro"}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </>
                  )}
                </>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
