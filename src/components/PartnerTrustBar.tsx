"use client";

import type { LangCode } from "@/lib/types";

interface PartnerTrustBarProps {
  lang: LangCode;
}

const FONT_STACK =
  "var(--font-open-sans), 'Segoe UI', system-ui, -apple-system, sans-serif";

/**
 * Monochrome static trust bar showcasing the 6 core travel platforms supported via FareTarget.
 * Renders as a balanced 6-logo horizontal row on Desktop and 3x2 Grid on Mobile (< 640px).
 */
export function PartnerTrustBar({ lang }: PartnerTrustBarProps) {
  const heading =
    lang === "de" ? "Unsere Flug- & Reisepartner" : lang === "en" ? "Our Partners" : "พาร์ทเนอร์ของเรา";

  return (
    <section className="ta-trust-bar" aria-label={heading}>
      <h2 className="ta-trust-heading">{heading}</h2>

      <div className="ta-trust-logos">
        {/* 1. Aviasales */}
        <div className="ta-trust-item" aria-label="Aviasales" title="Aviasales">
          <svg
            className="ta-trust-svg"
            viewBox="0 0 154 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <circle cx="15" cy="16" r="12.5" fill="currentColor" fillOpacity="0.12" />
            <path
              d="M21.8 9.2L14 17M21.8 9.2L16.5 23.6L14 17L7.4 14.5L21.8 9.2Z"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text
              x="34"
              y="22.5"
              fill="currentColor"
              fontFamily={FONT_STACK}
              fontSize="20.5"
              fontWeight="800"
              letterSpacing="-0.5"
            >
              aviasales
            </text>
          </svg>
        </div>

        {/* 2. Trip.com */}
        <div className="ta-trust-item" aria-label="Trip.com" title="Trip.com">
          <svg
            className="ta-trust-svg"
            viewBox="0 0 132 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <circle cx="14.5" cy="16" r="11" stroke="currentColor" strokeWidth="2.2" />
            <path d="M4.2 16h20.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            <path
              d="M14.5 5a15.5 15.5 0 0 1 0 22M14.5 5a15.5 15.5 0 0 0 0 22"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <text
              x="33"
              y="22.5"
              fill="currentColor"
              fontFamily={FONT_STACK}
              fontSize="21"
              fontWeight="800"
              letterSpacing="-0.5"
            >
              Trip<tspan fontWeight="600" opacity="0.82">.com</tspan>
            </text>
          </svg>
        </div>

        {/* 3. Agoda */}
        <div className="ta-trust-item" aria-label="Agoda" title="Agoda">
          <svg
            className="ta-trust-svg is-agoda"
            viewBox="0 0 106 34"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <text
              x="53"
              y="21"
              textAnchor="middle"
              fill="currentColor"
              fontFamily={FONT_STACK}
              fontSize="23"
              fontWeight="800"
              letterSpacing="-0.8"
            >
              agoda
            </text>
            <circle cx="29" cy="29.5" r="2.7" fill="currentColor" />
            <circle cx="41" cy="29.5" r="2.7" fill="currentColor" opacity="0.86" />
            <circle cx="53" cy="29.5" r="2.7" fill="currentColor" opacity="0.72" />
            <circle cx="65" cy="29.5" r="2.7" fill="currentColor" opacity="0.86" />
            <circle cx="77" cy="29.5" r="2.7" fill="currentColor" />
          </svg>
        </div>

        {/* 4. Expedia */}
        <div className="ta-trust-item" aria-label="Expedia" title="Expedia">
          <svg
            className="ta-trust-svg"
            viewBox="0 0 144 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <circle cx="15" cy="16" r="11.2" stroke="currentColor" strokeWidth="2.3" />
            <path
              d="M11 20.5L14.2 13.5L20 11L16.8 18L11 20.5Z"
              fill="currentColor"
            />
            <text
              x="34"
              y="22.5"
              fill="currentColor"
              fontFamily={FONT_STACK}
              fontSize="20.5"
              fontWeight="800"
              letterSpacing="-0.5"
            >
              Expedia
            </text>
          </svg>
        </div>

        {/* 5. Kiwi.com */}
        <div className="ta-trust-item" aria-label="Kiwi.com" title="Kiwi.com">
          <svg
            className="ta-trust-svg"
            viewBox="0 0 142 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <rect x="3" y="4.5" width="23" height="23" rx="6.5" fill="currentColor" />
            <path
              d="M10.5 10.5V21.5M18.8 10.5L13 16L18.8 21.5"
              stroke="#FFFFFF"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text
              x="34"
              y="22.5"
              fill="currentColor"
              fontFamily={FONT_STACK}
              fontSize="20.5"
              fontWeight="800"
              letterSpacing="-0.5"
            >
              Kiwi<tspan fontWeight="600" opacity="0.82">.com</tspan>
            </text>
          </svg>
        </div>

        {/* 6. Klook */}
        <div className="ta-trust-item" aria-label="Klook" title="Klook">
          <svg
            className="ta-trust-svg"
            viewBox="0 0 114 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M4 8.5A2.5 2.5 0 0 1 6.5 6H23.5A2.5 2.5 0 0 1 26 8.5V12.5A3.2 3.2 0 0 0 26 19.5V23.5A2.5 2.5 0 0 1 23.5 26H6.5A2.5 2.5 0 0 1 4 23.5V19.5A3.2 3.2 0 0 0 4 12.5V8.5Z"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path
              d="M11.5 11.2V20.8M18.2 11.2L13.5 16L18.2 20.8"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text
              x="34"
              y="22.5"
              fill="currentColor"
              fontFamily={FONT_STACK}
              fontSize="22"
              fontWeight="800"
              letterSpacing="-0.6"
            >
              klook
            </text>
          </svg>
        </div>
      </div>
    </section>
  );
}
