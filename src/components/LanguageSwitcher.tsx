"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { DropdownChevron } from "@/components/BrandIcons";
import type { LangCode } from "@/lib/types";

export type AppLang = LangCode;

interface LanguageSwitcherProps {
  lang: AppLang;
  onSelectLang?: (nextLang: AppLang) => void;
  thHref?: string;
  enHref?: string;
  deHref?: string;
  showTh?: boolean;
  showEn?: boolean;
  showDe?: boolean;
  className?: string;
}

const FLAG_URLS: Record<AppLang, string> = {
  th: "https://hatscripts.github.io/circle-flags/flags/th.svg",
  en: "https://hatscripts.github.io/circle-flags/flags/gb.svg",
  de: "https://hatscripts.github.io/circle-flags/flags/de.svg",
};

const LANG_OPTIONS: Array<{ code: AppLang; label: string; shortLabel: string }> = [
  { code: "th", label: "ไทย (TH)", shortLabel: "TH" },
  { code: "en", label: "English (EN)", shortLabel: "EN" },
  { code: "de", label: "Deutsch (DE)", shortLabel: "DE" },
];

export function LanguageSwitcher({
  lang,
  onSelectLang,
  thHref,
  enHref,
  deHref,
  showTh = true,
  showEn = true,
  showDe = true,
  className = "",
}: LanguageSwitcherProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const currentLabel = lang === "th" ? "TH" : lang === "de" ? "DE" : "EN";
  const hrefMap: Record<AppLang, string | undefined> = {
    th: thHref,
    en: enHref,
    de: deHref,
  };
  const visibleMap: Record<AppLang, boolean> = {
    th: showTh,
    en: showEn,
    de: showDe,
  };

  return (
    <div className={`ta-lang-wrap ${className}`.trim()} ref={wrapRef}>
      <button
        type="button"
        className="ta-lang-btn"
        style={{ height: 36 }}
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Language"
        aria-expanded={open}
      >
        <img className="ta-flag-dot" src={FLAG_URLS[lang]} alt={currentLabel} />
        <span>{currentLabel}</span>
        <DropdownChevron size={13} />
      </button>

      {open && (
        <div className="ta-lang-menu">
          {LANG_OPTIONS.filter((opt) => visibleMap[opt.code] || opt.code === lang).map((opt) => {
            const targetHref = hrefMap[opt.code];
            const shouldUseLink =
              Boolean(targetHref) &&
              (!onSelectLang || opt.code === "de" || lang === "de");

            if (shouldUseLink && targetHref) {
              return (
                <Link
                  key={opt.code}
                  href={targetHref}
                  className={`ta-lang-opt${lang === opt.code ? " active" : ""}`}
                  onClick={() => setOpen(false)}
                >
                  <img className="ta-flag-dot" src={FLAG_URLS[opt.code]} alt={opt.shortLabel} />
                  <span>{opt.label}</span>
                </Link>
              );
            }

            return (
              <button
                key={opt.code}
                type="button"
                className={`ta-lang-opt${lang === opt.code ? " active" : ""}`}
                onClick={() => {
                  onSelectLang?.(opt.code);
                  setOpen(false);
                }}
              >
                <img className="ta-flag-dot" src={FLAG_URLS[opt.code]} alt={opt.shortLabel} />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
