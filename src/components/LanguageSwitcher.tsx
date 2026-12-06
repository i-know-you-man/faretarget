"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { DropdownChevron } from "@/components/BrandIcons";

export type AppLang = "th" | "en";

interface LanguageSwitcherProps {
  lang: AppLang;
  onSelectLang?: (nextLang: AppLang) => void;
  thHref?: string;
  enHref?: string;
  className?: string;
}

const FLAG_URLS: Record<AppLang, string> = {
  th: "https://hatscripts.github.io/circle-flags/flags/th.svg",
  en: "https://hatscripts.github.io/circle-flags/flags/gb.svg",
};

export function LanguageSwitcher({
  lang,
  onSelectLang,
  thHref,
  enHref,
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

  const currentLabel = lang === "th" ? "TH" : "EN";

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
          {thHref && !onSelectLang ? (
            <Link
              href={thHref}
              className={`ta-lang-opt${lang === "th" ? " active" : ""}`}
              onClick={() => setOpen(false)}
            >
              <img className="ta-flag-dot" src={FLAG_URLS.th} alt="TH" />
              <span>ไทย (TH)</span>
            </Link>
          ) : (
            <button
              type="button"
              className={`ta-lang-opt${lang === "th" ? " active" : ""}`}
              onClick={() => {
                onSelectLang?.("th");
                setOpen(false);
              }}
            >
              <img className="ta-flag-dot" src={FLAG_URLS.th} alt="TH" />
              <span>ไทย (TH)</span>
            </button>
          )}

          {enHref && !onSelectLang ? (
            <Link
              href={enHref}
              className={`ta-lang-opt${lang === "en" ? " active" : ""}`}
              onClick={() => setOpen(false)}
            >
              <img className="ta-flag-dot" src={FLAG_URLS.en} alt="EN" />
              <span>English (EN)</span>
            </Link>
          ) : (
            <button
              type="button"
              className={`ta-lang-opt${lang === "en" ? " active" : ""}`}
              onClick={() => {
                onSelectLang?.("en");
                setOpen(false);
              }}
            >
              <img className="ta-flag-dot" src={FLAG_URLS.en} alt="EN" />
              <span>English (EN)</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
