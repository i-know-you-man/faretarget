"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  formatEstimatedDateRange,
  formatFlexBadgeLabel,
  formatMonthYearHeader,
  formatShortMonthSpan,
  formatThaiShortDateCe,
} from "@/lib/i18n";
import type { LangCode, SmartPlusDays, TripType } from "@/lib/types";
import { addDaysIso } from "@/lib/validation";

interface SmartDateRangePickerProps {
  open: boolean;
  activeField: "dep" | "ret";
  tripType: TripType;
  depDate: string;
  retDate: string;
  minDate: string;
  plusDays: SmartPlusDays;
  lang: LangCode;
  onChangeDates: (nextDep: string, nextRet: string) => void;
  onChangePlusDays: (next: SmartPlusDays) => void;
  onChangeActiveField: (field: "dep" | "ret") => void;
  onClose: () => void;
}

const WEEKDAYS_TH = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const WEEKDAYS_EN = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const WEEKDAYS_DE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

function toIsoDate(year: number, monthIndex0: number, day: number): string {
  const m = String(monthIndex0 + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function parseYearMonth(isoDate: string): { year: number; month: number } {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec((isoDate || "").trim());
  if (!m) {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }
  return {
    year: Number(m[1]),
    month: Math.max(0, Math.min(11, Number(m[2]) - 1)),
  };
}

function buildMonthCells(year: number, monthIndex0: number): Array<string | null> {
  const firstDow = new Date(Date.UTC(year, monthIndex0, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  const cells: Array<string | null> = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(toIsoDate(year, monthIndex0, day));
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export function SmartDateRangePicker({
  open,
  activeField,
  tripType,
  depDate,
  retDate,
  minDate,
  plusDays,
  lang,
  onChangeDates,
  onChangePlusDays,
  onChangeActiveField,
  onClose,
}: SmartDateRangePickerProps) {
  const isTh = lang === "th";
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const initialYm = useMemo(() => {
    const anchor =
      activeField === "ret" && tripType === "Round-trip" && retDate
        ? retDate
        : depDate || minDate;
    return parseYearMonth(anchor);
  }, [activeField, depDate, minDate, retDate, tripType]);

  const [viewYear, setViewYear] = useState(initialYm.year);
  const [viewMonth, setViewMonth] = useState(initialYm.month);

  useEffect(() => {
    if (!open) return;
    const anchor =
      activeField === "ret" && tripType === "Round-trip" && retDate
        ? retDate
        : depDate || minDate;
    const ym = parseYearMonth(anchor);
    const minYm = parseYearMonth(minDate);
    if (ym.year < minYm.year || (ym.year === minYm.year && ym.month < minYm.month)) {
      setViewYear(minYm.year);
      setViewMonth(minYm.month);
    } else {
      setViewYear(ym.year);
      setViewMonth(ym.month);
    }
  }, [open, activeField, depDate, retDate, minDate, tripType]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("[data-ta-date-trigger='true']")) return;
      if (sheetRef.current && !sheetRef.current.contains(target)) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    document.addEventListener("mousedown", handleOutside);
    return () => {
      window.removeEventListener("keydown", handleKey);
      document.removeEventListener("mousedown", handleOutside);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const mq = window.matchMedia("(max-width: 767px)");
    if (!mq.matches) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const minYm = useMemo(() => parseYearMonth(minDate), [minDate]);
  const canGoPrev =
    viewYear > minYm.year || (viewYear === minYm.year && viewMonth > minYm.month);

  const nextMonthInfo = useMemo(() => {
    if (viewMonth === 11) return { year: viewYear + 1, month: 0 };
    return { year: viewYear, month: viewMonth + 1 };
  }, [viewYear, viewMonth]);

  const month1Cells = useMemo(
    () => buildMonthCells(viewYear, viewMonth),
    [viewYear, viewMonth]
  );
  const month2Cells = useMemo(
    () => buildMonthCells(nextMonthInfo.year, nextMonthInfo.month),
    [nextMonthInfo.year, nextMonthInfo.month]
  );

  const depFlexEnd = useMemo(
    () => (plusDays > 0 && depDate ? addDaysIso(depDate, plusDays) : depDate),
    [depDate, plusDays]
  );
  const retFlexEnd = useMemo(
    () =>
      tripType === "Round-trip" && plusDays > 0 && retDate
        ? addDaysIso(retDate, plusDays)
        : retDate,
    [tripType, plusDays, retDate]
  );

  if (!open) return null;

  const shiftMonth = (delta: number) => {
    const dt = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    const ny = dt.getUTCFullYear();
    const nm = dt.getUTCMonth();
    if (ny < minYm.year || (ny === minYm.year && nm < minYm.month)) return;
    setViewYear(ny);
    setViewMonth(nm);
  };

  const handleSelectIso = (iso: string) => {
    if (iso < minDate) return;
    if (tripType === "One-way") {
      const safeRet = retDate && retDate >= iso ? retDate : addDaysIso(iso, 7);
      onChangeDates(iso, safeRet);
      return;
    }

    if (activeField === "dep") {
      const nextRet = retDate && retDate >= iso ? retDate : addDaysIso(iso, 7);
      onChangeDates(iso, nextRet);
      onChangeActiveField("ret");
      return;
    }

    if (iso < depDate) {
      const nextRet = retDate && retDate >= iso ? retDate : addDaysIso(iso, 7);
      onChangeDates(iso, nextRet);
      return;
    }
    onChangeDates(depDate, iso);
  };

  const weekdays = isTh ? WEEKDAYS_TH : lang === "de" ? WEEKDAYS_DE : WEEKDAYS_EN;
  const isDe = lang === "de";

  const summaryText = (() => {
    if (tripType === "One-way") {
      if (plusDays === 0) {
        return isTh
          ? `สแกนราคาวันที่ ${formatThaiShortDateCe(depDate, "th")} (ตรงเป๊ะ)`
          : isDe
            ? `Suche am ${formatThaiShortDateCe(depDate, "de")} (Exakt)`
            : `Scanning ${formatThaiShortDateCe(depDate, "en")} (Exact)`;
      }
      const rangeStr = formatEstimatedDateRange(depDate, plusDays, lang);
      return isTh ? `สแกนราคาช่วง ${rangeStr}` : isDe ? `Suche im Zeitraum ${rangeStr}` : `Scanning ${rangeStr}`;
    }

    const outSpan = formatShortMonthSpan(depDate, plusDays, lang);
    const retSpan = formatShortMonthSpan(retDate, plusDays, lang);
    if (plusDays === 0) {
      return isTh
        ? `สแกนวันตรงเป๊ะ ทั้งขาไป (${outSpan}) และขากลับ (${retSpan})`
        : isDe
          ? `Exakte Daten: Hinflug (${outSpan}) & Rückflug (${retSpan})`
          : `Exact dates for outbound (${outSpan}) & return (${retSpan})`;
    }
    const badge = formatFlexBadgeLabel(plusDays, lang);
    return isTh
      ? `ใช้ ${badge} ทั้งขาไป (${outSpan}) และขากลับ (${retSpan})`
      : isDe
        ? `${badge} für Hinflug (${outSpan}) & Rückflug (${retSpan})`
        : `Using ${badge} for outbound (${outSpan}) & return (${retSpan})`;
  })();

  const renderMonthPanel = (
    panelYear: number,
    panelMonth: number,
    cells: Array<string | null>,
    panelIdx: 0 | 1
  ) => (
    <div
      key={`${panelYear}-${panelMonth}`}
      className={`ta-cal-month${panelIdx === 1 ? " is-second-month" : ""}`}
    >
      <div className="ta-cal-month-head">
        {panelIdx === 0 ? (
          <button
            type="button"
            className="ta-cal-nav-btn"
            disabled={!canGoPrev}
            onClick={() => shiftMonth(-1)}
            aria-label={isTh ? "เดือนก่อนหน้า" : isDe ? "Vorheriger Monat" : "Previous month"}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
        ) : (
          <span className="ta-cal-nav-spacer" aria-hidden="true" />
        )}

        <div className="ta-cal-month-title">
          {formatMonthYearHeader(panelYear, panelMonth, lang)}
        </div>

        <button
          type="button"
          className={`ta-cal-nav-btn${panelIdx === 0 ? " is-mobile-only-nav" : ""}`}
          onClick={() => shiftMonth(1)}
          aria-label={isTh ? "เดือนถัดไป" : isDe ? "Nächster Monat" : "Next month"}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>

      <div className="ta-cal-weekdays">
        {weekdays.map((wd) => (
          <div key={wd} className="ta-cal-weekday">
            {wd}
          </div>
        ))}
      </div>

      <div className="ta-cal-grid">
        {cells.map((iso, idx) => {
          if (!iso) {
            return <div key={`empty-${idx}`} className="ta-cal-day is-empty" aria-hidden="true" />;
          }
          const dayNum = Number(iso.slice(8, 10));
          const isDisabled = iso < minDate;
          const isDepPrimary = iso === depDate;
          const isRetPrimary = tripType === "Round-trip" && iso === retDate;
          const isPrimary = isDepPrimary || isRetPrimary;

          const inDepFlex = plusDays > 0 && iso > depDate && iso <= depFlexEnd;
          const inRetFlex =
            tripType === "Round-trip" &&
            plusDays > 0 &&
            iso > retDate &&
            iso <= retFlexEnd;
          const isFlex = !isPrimary && (inDepFlex || inRetFlex);

          const isSpanStart =
            plusDays > 0 && (isDepPrimary || isRetPrimary);
          const isSpanEnd =
            plusDays > 0 &&
            ((iso === depFlexEnd && iso !== depDate) ||
              (tripType === "Round-trip" && iso === retFlexEnd && iso !== retDate));

          const cls = [
            "ta-cal-day",
            isDisabled ? "is-disabled" : "",
            isPrimary ? "is-primary" : "",
            isFlex ? "is-flex" : "",
            isSpanStart ? "is-span-start" : "",
            isSpanEnd ? "is-span-end" : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <button
              key={iso}
              type="button"
              disabled={isDisabled}
              className={cls}
              onClick={() => handleSelectIso(iso)}
              aria-pressed={isPrimary}
              aria-label={formatThaiShortDateCe(iso, lang)}
            >
              <span>{dayNum}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="ta-cal-overlay" role="dialog" aria-modal="true" aria-label={isTh ? "เลือกวันเดินทางและวันยืดหยุ่น" : "Select travel dates and flexible days"}>
      <div
        className="ta-cal-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />
      <div ref={sheetRef} className="ta-cal-sheet">
        {/* Mobile Drag Handle + Header */}
        <div className="ta-cal-mobile-top">
          <div className="ta-cal-handle" aria-hidden="true" />
          <div className="ta-cal-mobile-head">
            <span className="ta-cal-mobile-title">
              {isTh ? "เลือกวันเดินทาง" : "Select Travel Dates"}
            </span>
            <button
              type="button"
              className="ta-cal-close-btn"
              onClick={onClose}
              aria-label={isTh ? "ปิดปฏิทิน" : "Close calendar"}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        {/* Active Field Indicator / Switcher for Round-trip */}
        {tripType === "Round-trip" && (
          <div className="ta-cal-field-tabs">
            <button
              type="button"
              className={`ta-cal-field-tab${activeField === "dep" ? " active" : ""}`}
              onClick={() => onChangeActiveField("dep")}
            >
              <span className="ta-cal-field-tab-lbl">
                {isTh ? "ขาไป" : isDe ? "Hinflug" : "Outbound"}
              </span>
              <span className="ta-cal-field-tab-val">
                {formatEstimatedDateRange(depDate, plusDays, lang)}
              </span>
            </button>
            <button
              type="button"
              className={`ta-cal-field-tab${activeField === "ret" ? " active" : ""}`}
              onClick={() => onChangeActiveField("ret")}
            >
              <span className="ta-cal-field-tab-lbl">
                {isTh ? "ขากลับ" : isDe ? "Rückflug" : "Return"}
              </span>
              <span className="ta-cal-field-tab-val">
                {formatEstimatedDateRange(retDate, plusDays, lang)}
              </span>
            </button>
          </div>
        )}

        {/* Calendar Months Grid (Dual on Desktop, Single on Mobile) */}
        <div className="ta-cal-months-wrap">
          {renderMonthPanel(viewYear, viewMonth, month1Cells, 0)}
          {renderMonthPanel(nextMonthInfo.year, nextMonthInfo.month, month2Cells, 1)}
        </div>

        {/* Calendar Footer: Linked Forward-Only Flexible Days + Live Summary */}
        <div className="ta-cal-footer">
          <div className="ta-cal-legend-row">
            <div className="ta-cal-legend-item">
              <span className="ta-cal-swatch is-primary" aria-hidden="true" />
              <span>{isTh ? "วันที่หลัก" : isDe ? "Reisedatum" : "Selected date"}</span>
            </div>
            <div className="ta-cal-legend-item">
              <span className="ta-cal-swatch is-flex" aria-hidden="true" />
              <span>
                {isTh
                  ? "สแกนเพิ่มล่วงหน้า (+1 ถึง +3 วัน)"
                  : isDe
                    ? "Flexibler Zeitraum (+1 bis +3 Tage)"
                    : "Forward flex scan (+1 to +3d)"}
              </span>
            </div>
          </div>

          <div
            className="ta-cal-flex-bar"
            role="group"
            aria-label={isTh ? "ช่วงวันยืดหยุ่นแบบเดินหน้า" : isDe ? "Flexible Reisetage" : "Forward flexible days"}
          >
            {([0, 1, 2, 3] as SmartPlusDays[]).map((d) => (
              <button
                key={d}
                type="button"
                className={`ta-cal-flex-btn${plusDays === d ? " active" : ""}`}
                onClick={() => onChangePlusDays(d)}
              >
                {formatFlexBadgeLabel(d, lang)}
              </button>
            ))}
          </div>

          <div className="ta-cal-footer-bottom">
            <div className="ta-cal-summary-line">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ flexShrink: 0 }}
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              <span>{summaryText}</span>
            </div>

            <button
              type="button"
              className="ta-cal-done-btn"
              onClick={onClose}
            >
              {isTh ? "ยืนยัน" : isDe ? "Übernehmen" : "Done"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
