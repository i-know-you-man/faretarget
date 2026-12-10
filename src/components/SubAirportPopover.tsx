"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ORIGIN_MULTI_BANGKOK } from "@/lib/catalog";
import type { AirportInfo, LangCode } from "@/lib/types";
import { DropdownChevron } from "./BrandIcons";

interface SubAirportPopoverProps {
  macroKey: string;
  macroLabel: string;
  side: "orig" | "dest";
  allHubs: string[];
  primaryHubs: string[];
  selected: string[];
  airports: Record<string, AirportInfo>;
  compact?: boolean;
  variant?: "pill" | "split";
  lang: LangCode;
  onChange: (nextSelected: string[]) => void;
}

export function SubAirportPopover({
  macroKey,
  macroLabel,
  side,
  allHubs,
  primaryHubs,
  selected,
  airports,
  compact = false,
  variant = "pill",
  lang,
  onChange,
}: SubAirportPopoverProps) {
  const isTh = lang === "th";
  const isDe = lang === "de";
  const btnRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [pos, setPos] = useState({ left: 16, top: 120 });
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

  useEffect(() => {
    if (!open) return;
    if (isMobile) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
    const updatePos = () => {
      const el = btnRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vw = window.innerWidth || 1200;
      const w = Math.min(580, vw - 24);
      let left = r.left;
      if (left + w > vw - 12) left = Math.max(12, vw - w - 12);
      const top = Math.min(r.bottom + 8, Math.max(16, (window.innerHeight || 800) - 460));
      setPos({ left, top });
    };
    updatePos();

    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (
        popRef.current &&
        !popRef.current.contains(t) &&
        btnRef.current &&
        !btnRef.current.contains(t)
      ) {
        setOpen(false);
      }
    };
    window.addEventListener("resize", updatePos);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("resize", updatePos);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open, isMobile]);

  const filteredHubs = useMemo(() => {
    const q = search.trim().toUpperCase();
    if (!q) return allHubs;
    return allHubs.filter((code) => {
      const info = airports[code];
      return (
        code.includes(q) ||
        (info?.th_name || "").toUpperCase().includes(q) ||
        (info?.th_city || "").toUpperCase().includes(q) ||
        (info?.city || "").toUpperCase().includes(q) ||
        (info?.name || "").toUpperCase().includes(q)
      );
    });
  }, [allHubs, airports, search]);

  const selSet = useMemo(() => new Set(selected), [selected]);
  const hasPrimary = primaryHubs.length > 0 && primaryHubs.length < allHubs.length;
  const primList = useMemo(
    () => primaryHubs.filter((c) => filteredHubs.includes(c)),
    [primaryHubs, filteredHubs]
  );
  const secList = useMemo(
    () => filteredHubs.filter((c) => !primaryHubs.includes(c)),
    [filteredHubs, primaryHubs]
  );

  const toggleHub = (code: string) => {
    if (selSet.has(code)) {
      onChange(selected.filter((c) => c !== code));
    } else {
      onChange([...selected, code]);
    }
  };

  const triggerLabel = compact
    ? `${isTh ? "ย่อย" : isDe ? "Wahl" : "Sub"} (${selected.length}/${allHubs.length})`
    : `${isTh ? "สนามบินย่อย" : isDe ? "Flughäfen" : "Airports"} (${selected.length}/${allHubs.length})`;

  const isBangkok =
    macroKey.toUpperCase() === ORIGIN_MULTI_BANGKOK ||
    macroKey.toUpperCase() === "COUNTRY_TH";

  const renderGrid = (list: string[]) => (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
        gap: 6,
      }}
    >
      {list.map((code) => {
        const info = airports[code];
        const checked = selSet.has(code);
        const labelText = isTh
          ? `${code} - ${info?.th_name || info?.th_city || info?.city || code}`
          : `${code} - ${info?.city || info?.name || code}`;
        return (
          <label
            key={code}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "7px 10px",
              borderRadius: 10,
              border: `1.5px solid ${checked ? "#36CE66" : "#E2E8F0"}`,
              background: checked ? "#F0FDF4" : "#FFFFFF",
              fontSize: "0.8rem",
              fontWeight: 600,
              color: "#1E293B",
              cursor: "pointer",
              minWidth: 0,
            }}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => toggleHub(code)}
              style={{ accentColor: "#16A34A", flexShrink: 0 }}
            />
            <span
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
              title={labelText}
            >
              {labelText}
            </span>
          </label>
        );
      })}
    </div>
  );

  return (
    <>
      {variant === "split" ? (
        <button
          ref={btnRef}
          type="button"
          className={`ta-sub-split-btn${selected.length === 0 ? " empty" : ""}`}
          onClick={() => setOpen((o) => !o)}
          aria-label={
            isTh
              ? `เลือกสนามบินย่อย (${selected.length}/${allHubs.length})`
              : isDe
                ? `Flughäfen auswählen (${selected.length}/${allHubs.length})`
                : `Select sub-airports (${selected.length}/${allHubs.length})`
          }
        >
          <span className="ta-sub-split-label">
            {isTh ? "สนามบิน" : isDe ? "Flughäfen" : "Airports"}
          </span>
          <span className="ta-sub-split-count">
            <span>{selected.length}/{allHubs.length}</span>
            <DropdownChevron size={11} />
          </span>
        </button>
      ) : (
        <button
          ref={btnRef}
          type="button"
          className={`ta-subpill-btn${selected.length === 0 ? " empty" : ""}`}
          onClick={() => setOpen((o) => !o)}
        >
          <span>{triggerLabel}</span>
          <DropdownChevron size={12} />
        </button>
      )}

      {mounted &&
        open &&
        isMobile &&
        createPortal(
          <div
            ref={popRef}
            className="ta-mobile-modal"
            role="dialog"
            aria-modal="true"
            aria-label={macroLabel}
          >
            <div className="ta-mobile-modal-header">
              <div className="ta-mobile-modal-title-group">
                <h2 className="ta-mobile-modal-title">{macroLabel}</h2>
                <span className={`ta-mobile-count-pill${selected.length === 0 ? " empty" : ""}`}>
                  {isTh
                    ? `เลือก ${selected.length}/${allHubs.length} สนามบิน`
                    : `${selected.length}/${allHubs.length}`}
                </span>
              </div>
              <button
                type="button"
                className="ta-mobile-modal-close"
                aria-label={isTh ? "ปิด" : isDe ? "Schließen" : "Close"}
                onClick={() => setOpen(false)}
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
                  type="text"
                  className="ta-mobile-pill-search-input"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    isTh
                      ? "พิมพ์ชื่อสนามบินหรือรหัส IATA เช่น KIX, NRT..."
                      : isDe
                        ? "Flughafenname oder IATA-Code suchen..."
                        : "Search airport name or IATA code..."
                  }
                  aria-label={isTh ? "ค้นหาสนามบิน" : isDe ? "Flughäfen suchen" : "Search airports"}
                />
                {search.length > 0 && (
                  <button
                    type="button"
                    className="ta-mobile-pill-search-clear"
                    aria-label={isTh ? "ล้างข้อความ" : isDe ? "Leeren" : "Clear search"}
                    onClick={() => setSearch("")}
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

            <div className="ta-mobile-sub-actions">
              {hasPrimary && (
                <button
                  type="button"
                  className="ta-mobile-sub-action-btn primary"
                  onClick={() => onChange([...primaryHubs])}
                >
                  {isBangkok && side === "orig"
                    ? isTh
                      ? "เฉพาะ กทม. (2)"
                      : isDe
                        ? "Nur Bangkok (2)"
                        : "Bangkok Only (2)"
                    : isTh
                      ? `เฉพาะฮับหลัก (${primaryHubs.length})`
                      : isDe
                        ? `Haupt-Hubs (${primaryHubs.length})`
                        : `Main Hubs (${primaryHubs.length})`}
                </button>
              )}
              <button
                type="button"
                className="ta-mobile-sub-action-btn"
                onClick={() => onChange([...allHubs])}
              >
                {isTh
                  ? `เลือกทั้งหมด (${allHubs.length})`
                  : isDe
                    ? `Alle (${allHubs.length})`
                    : `Select All (${allHubs.length})`}
              </button>
            </div>

            <div className="ta-mobile-modal-body ta-mobile-sub-list">
              {filteredHubs.length === 0 ? (
                <div style={{ padding: 24, textAlign: "center", color: "#94A3B8", fontSize: "0.86rem" }}>
                  {isTh
                    ? "ไม่พบสนามบินที่ค้นหา"
                    : isDe
                      ? "Keine passenden Flughäfen gefunden"
                      : "No matching airports found"}
                </div>
              ) : (
                filteredHubs.map((code) => {
                  const info = airports[code];
                  const checked = selSet.has(code);
                  const labelText = isTh
                    ? `${code} - ${info?.th_name || info?.th_city || info?.city || code}`
                    : `${code} - ${info?.city || info?.name || code}`;
                  return (
                    <label
                      key={`mob-hub-${code}`}
                      className={`ta-mobile-sub-item${checked ? " checked" : ""}`}
                    >
                      <input
                        type="checkbox"
                        className="ta-mobile-sub-checkbox-input"
                        checked={checked}
                        onChange={() => toggleHub(code)}
                      />
                      <span className="ta-mobile-sub-checkbox-box" aria-hidden="true">
                        {checked && (
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#FFFFFF"
                            strokeWidth="3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </span>
                      <span className="ta-mobile-sub-item-text">{labelText}</span>
                    </label>
                  );
                })
              )}
            </div>

            <div className="ta-mobile-modal-footer">
              <button
                type="button"
                className="ta-mobile-modal-confirm"
                onClick={() => setOpen(false)}
              >
                {isTh
                  ? `ยืนยัน (${selected.length} สนามบิน)`
                  : isDe
                    ? `Übernehmen (${selected.length} Flughäfen)`
                    : `Confirm (${selected.length} Airports)`}
              </button>
            </div>
          </div>,
          document.body
        )}

      {mounted &&
        open &&
        !isMobile &&
        createPortal(
          <div
            ref={popRef}
            className="ta-popover-card"
            style={{ left: pos.left, top: pos.top }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div style={{ fontSize: "0.95rem", fontWeight: 700, color: "#0F172A" }}>
                {macroLabel}
              </div>
              <span
                style={{
                  background: selected.length === 0 ? "#FEE2E2" : "#DCFCE7",
                  color: selected.length === 0 ? "#B91C1C" : "#15803D",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  padding: "3px 10px",
                  borderRadius: 9999,
                  whiteSpace: "nowrap",
                }}
              >
                {isTh
                  ? `เลือก ${selected.length}/${allHubs.length} สนามบิน`
                  : isDe
                    ? `Ausgewählt ${selected.length}/${allHubs.length}`
                    : `Selected ${selected.length}/${allHubs.length}`}
              </span>
            </div>

            {allHubs.length > 4 && (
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
                  type="text"
                  className="ta-mobile-pill-search-input"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    isTh
                      ? "พิมพ์ชื่อสนามบินหรือรหัส IATA เช่น KIX, NRT..."
                      : isDe
                        ? "Flughafenname oder IATA-Code suchen..."
                        : "Search airport name or IATA code..."
                  }
                  aria-label={isTh ? "ค้นหาสนามบิน" : isDe ? "Flughäfen suchen" : "Search airports"}
                />
                {search.length > 0 && (
                  <button
                    type="button"
                    className="ta-mobile-pill-search-clear"
                    aria-label={isTh ? "ล้างข้อความ" : isDe ? "Leeren" : "Clear search"}
                    onClick={() => setSearch("")}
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
            )}

            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {hasPrimary && (
                <button
                  type="button"
                  onClick={() => onChange([...primaryHubs])}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    background: "#ECFDF5",
                    color: "#047857",
                    border: "1.5px solid #A7F3D0",
                    borderRadius: 9999,
                    fontWeight: 700,
                    fontSize: "0.76rem",
                    padding: "5px 12px",
                    cursor: "pointer",
                  }}
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                  <span>
                    {isBangkok && side === "orig"
                      ? isTh
                        ? "เฉพาะ กทม. (2)"
                        : isDe
                          ? "Nur Bangkok (2)"
                          : "Bangkok Only (2)"
                      : isTh
                        ? `เฉพาะฮับหลัก (${primaryHubs.length})`
                        : isDe
                          ? `Haupt-Hubs (${primaryHubs.length})`
                          : `Main Hubs (${primaryHubs.length})`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onChange([...allHubs])}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  background: "#F0FDF4",
                  color: "#15803D",
                  border: "1.5px solid #86EFAC",
                  borderRadius: 9999,
                  fontWeight: 700,
                  fontSize: "0.76rem",
                  padding: "5px 12px",
                  cursor: "pointer",
                }}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>
                  {isTh
                    ? `เลือกทั้งหมด (${allHubs.length})`
                    : isDe
                      ? `Alle wählen (${allHubs.length})`
                      : `Select All (${allHubs.length})`}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onChange([])}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  background: "#F8FAFC",
                  color: "#64748B",
                  border: "1.5px solid #CBD5E1",
                  borderRadius: 9999,
                  fontWeight: 700,
                  fontSize: "0.76rem",
                  padding: "5px 12px",
                  cursor: "pointer",
                }}
              >
                <svg
                  width="14"
                  height="14"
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
                <span>{isTh ? "ล้างทั้งหมด" : isDe ? "Auswahl aufheben" : "Clear All"}</span>
              </button>
            </div>

            <div
              style={{
                overflowY: "auto",
                maxHeight: 270,
                paddingRight: 4,
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              {filteredHubs.length === 0 ? (
                <div style={{ padding: 20, textAlign: "center", color: "#94A3B8", fontSize: "0.85rem" }}>
                  {isTh ? "ไม่พบสนามบินที่ค้นหา" : isDe ? "Keine Flughäfen gefunden" : "No matching airports found"}
                </div>
              ) : hasPrimary && !search.trim() ? (
                <>
                  {primList.length > 0 && (
                    <>
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          color: "#334155",
                        }}
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#059669"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                        </svg>
                        <span>
                          {isBangkok && side === "orig"
                            ? isTh
                              ? `สนามบินหลัก กรุงเทพฯ (${primList.length} แห่ง)`
                              : isDe
                                ? `Hauptflughäfen Bangkok (${primList.length})`
                                : `Bangkok Main Airports (${primList.length})`
                            : isTh
                              ? `สนามบินหลักยอดนิยม (${primList.length} แห่ง)`
                              : isDe
                                ? `Wichtigste Hubs (${primList.length})`
                                : `Top Primary Hubs (${primList.length})`}
                        </span>
                      </div>
                      {renderGrid(primList)}
                    </>
                  )}
                  {secList.length > 0 && (
                    <>
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          color: "#334155",
                          marginTop: 4,
                        }}
                      >
                        <svg
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#0284C7"
                          strokeWidth="2.1"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="12" r="10" />
                          <line x1="2" y1="12" x2="22" y2="12" />
                          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                        </svg>
                        <span>
                          {isTh
                            ? `สนามบินนานาชาติภูมิภาค (${secList.length} แห่ง)`
                            : isDe
                              ? `Regionale Flughäfen (${secList.length})`
                              : `Regional Airports (${secList.length})`}
                        </span>
                      </div>
                      {renderGrid(secList)}
                    </>
                  )}
                </>
              ) : (
                renderGrid(filteredHubs)
              )}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderTop: "1px solid #F1F5F9",
                paddingTop: 10,
                gap: 10,
              }}
            >
              <div style={{ fontSize: "0.78rem", fontWeight: 600, color: "#475569" }}>
                {selected.length === allHubs.length
                  ? isTh
                    ? `รวม ${selected.length} จาก ${allHubs.length} สนามบิน`
                    : isDe
                      ? `Alle ${allHubs.length} Flughäfen gewählt`
                      : `All ${allHubs.length} airports selected`
                  : selected.length === 0
                    ? isTh
                      ? "ยังไม่ได้เลือกสนามบินใดเลย"
                      : isDe
                        ? "Keine Flughäfen ausgewählt"
                        : "No airports selected"
                    : `${selected.slice(0, 4).join(", ")}${selected.length > 4 ? ` +${selected.length - 4}` : ""}`}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
