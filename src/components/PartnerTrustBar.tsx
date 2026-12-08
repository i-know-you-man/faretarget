"use client";

import type { LangCode } from "@/lib/types";

interface PartnerTrustBarProps {
  lang: LangCode;
}

/**
 * Monochrome static trust bar showcasing the 6 core travel platforms supported via FareTarget.
 * Renders as a clean 6-item horizontal row on Desktop and 3x2 Grid on Mobile (< 640px).
 */
export function PartnerTrustBar({ lang }: PartnerTrustBarProps) {
  const heading = lang === "en" ? "Our Partners" : "พาร์ทเนอร์ของเรา";

  return (
    <section
      className="ta-trust-bar"
      aria-label={heading}
    >
      <div className="ta-trust-heading">{heading}</div>

      <div className="ta-trust-logos">
        {/* 1. Aviasales */}
        <div className="ta-trust-item" aria-label="Aviasales">
          <svg
            className="ta-trust-mark"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M22 2L11 13" />
            <path d="M22 2L15 22L11 13L2 9L22 2Z" />
          </svg>
          <span className="ta-trust-word">Aviasales</span>
        </div>

        {/* 2. Trip.com */}
        <div className="ta-trust-item" aria-label="Trip.com">
          <svg
            className="ta-trust-mark"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9.2" />
            <path d="M3.5 12h17" />
            <path d="M12 2.8a14.5 14.5 0 0 1 0 18.4" />
            <path d="M12 2.8a14.5 14.5 0 0 0 0 18.4" />
          </svg>
          <span className="ta-trust-word">Trip.com</span>
        </div>

        {/* 3. Agoda */}
        <div className="ta-trust-item" aria-label="Agoda">
          <svg
            className="ta-trust-mark"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <circle cx="7.5" cy="9" r="2.2" />
            <circle cx="16.5" cy="9" r="2.2" />
            <circle cx="12" cy="5.8" r="2" />
            <circle cx="8.8" cy="16.2" r="2.1" />
            <circle cx="15.2" cy="16.2" r="2.1" />
          </svg>
          <span className="ta-trust-word is-lowercase">agoda</span>
        </div>

        {/* 4. Expedia */}
        <div className="ta-trust-item" aria-label="Expedia">
          <svg
            className="ta-trust-mark"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9.2" />
            <polygon points="15.8 8.2 13.7 13.7 8.2 15.8 10.3 10.3 15.8 8.2" fill="currentColor" stroke="none" />
          </svg>
          <span className="ta-trust-word">Expedia</span>
        </div>

        {/* 5. Kiwi.com */}
        <div className="ta-trust-item" aria-label="Kiwi.com">
          <svg
            className="ta-trust-mark"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3.5" y="4.5" width="17" height="15" rx="4" />
            <path d="M8.5 8.5v7" />
            <path d="M14.5 8.5L10.5 12l4 3.5" />
          </svg>
          <span className="ta-trust-word">Kiwi.com</span>
        </div>

        {/* 6. Klook */}
        <div className="ta-trust-item" aria-label="Klook">
          <svg
            className="ta-trust-mark"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7z" />
            <path d="M10 9.5v5" />
            <path d="M14 9.5l-2.8 2.5L14 14.5" />
          </svg>
          <span className="ta-trust-word is-lowercase">klook</span>
        </div>
      </div>
    </section>
  );
}
