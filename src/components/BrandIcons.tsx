import React from "react";

export function TargetAirLogo({
  size = 34,
  surface = "dark",
}: {
  size?: number;
  surface?: "dark" | "light";
}) {
  const isLight = surface === "light";
  const gradId = isLight ? "taLogoRingGradLight" : "taLogoRingGrad";
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      style={{
        filter: isLight ? "none" : "drop-shadow(0 2px 8px rgba(10, 25, 47, 0.25))",
        flexShrink: 0,
      }}
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="4"
          y1="4"
          x2="36"
          y2="36"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor={isLight ? "#0A192F" : "#FFFFFF"} stopOpacity="0.96" />
          <stop offset="1" stopColor="#36CE66" stopOpacity="0.96" />
        </linearGradient>
      </defs>
      <circle
        cx="20"
        cy="20"
        r="17"
        fill={isLight ? "rgba(10,25,47,0.06)" : "rgba(255,255,255,0.14)"}
        stroke={`url(#${gradId})`}
        strokeWidth="1.8"
      />
      <path
        d="M10.5 29.5C12.5 27.5 14.2 25.5 16.5 23.2"
        stroke="#36CE66"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="2.4 2.4"
      />
      <g transform="translate(2 -2) rotate(45 20 20)">
        <path
          d="M20 9.5C21.2 9.5 21.8 11 21.8 13V17.4L29 21.8C29.4 22.1 29.5 22.8 29.1 23.2C28.8 23.5 28.4 23.5 28 23.4L21.8 21.3V26L24.4 27.8V29.3L20 28.2L15.6 29.3V27.8L18.2 26V21.3L12 23.4C11.6 23.5 11.2 23.5 10.9 23.2C10.5 22.8 10.6 22.1 11 21.8L18.2 17.4V13C18.2 11 18.8 9.5 20 9.5Z"
          fill={isLight ? "#0A192F" : "#FFFFFF"}
        />
      </g>
    </svg>
  );
}

export type BrandIconName =
  | "plane_direct"
  | "plane_route"
  | "takeoff"
  | "landing"
  | "radar"
  | "radar_plane"
  | "radar_plane_light"
  | "bell_radar"
  | "globe_flight"
  | "target_route"
  | "trophy"
  | "medal"
  | "best_value"
  | "calendar"
  | "price_tag"
  | "passengers"
  | "clock"
  | "search"
  | "share"
  | "line_chat"
  | "facebook"
  | "copy"
  | "table"
  | "check_circle"
  | "info"
  | "warn"
  | "sync"
  | "bolt"
  | "swap";

export function BrandIcon({
  name,
  size = 16,
  color = "currentColor",
  accent = "#36CE66",
}: {
  name: BrandIconName;
  size?: number;
  color?: string;
  accent?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ display: "inline-block", verticalAlign: "middle", flexShrink: 0 }}
    >
      {name === "plane_direct" && (
        <>
          <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
          <circle cx="11.5" cy="3.5" r="1.5" fill={accent} stroke="none" />
        </>
      )}
      {name === "plane_route" && (
        <g transform="rotate(90 12 12)">
          <path
            d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"
            fill={color}
            stroke="none"
          />
        </g>
      )}
      {name === "takeoff" && (
        <>
          <path d="M3 20h18" />
          <path d="M4.5 14.5l3-1 3.5 2 8-4.5a1.5 1.5 0 0 0-1.5-2.6L11 11.5 6.5 8.5l-2 1 3 4-3 1z" />
        </>
      )}
      {name === "landing" && (
        <>
          <path d="M3 20h18" />
          <path d="M4.5 8.5l2.5 1.5 4.2-1.5 6.8 5.2a1.5 1.5 0 0 1-1.6 2.5L9.5 13l-4.5 1-1.5-1.5 2.5-2.2-1.5-1.8z" />
        </>
      )}
      {name === "target_route" && (
        <>
          <circle cx="6" cy="17" r="2.5" />
          <circle cx="18" cy="7" r="2.5" stroke={accent} fill="#DCFCE7" />
          <path d="M8.2 15.2C10.5 12 13 11.5 15.8 8.8" strokeDasharray="2.5 2.5" />
        </>
      )}
      {name === "trophy" && (
        <>
          <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z" />
          <path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
          <circle cx="12" cy="8.5" r="1.5" fill={accent} stroke="none" />
        </>
      )}
      {name === "medal" && (
        <>
          <circle cx="12" cy="14" r="6" />
          <path d="M9 3l3 5 3-5M6.5 3h11" />
          <circle cx="12" cy="14" r="2" fill={accent} stroke="none" />
        </>
      )}
      {name === "best_value" && (
        <>
          <path d="M12 3l2.4 5.2L20 9l-4.1 3.9 1 5.6L12 15.8l-4.9 2.7 1-5.6L4 9l5.6-.8L12 3z" />
          <circle cx="12" cy="11.5" r="1.5" fill={accent} stroke="none" />
        </>
      )}
      {name === "calendar" && (
        <>
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M3 10h18M8 3v4M16 3v4" />
          <circle cx="16" cy="15" r="1.5" fill={accent} stroke="none" />
        </>
      )}
      {name === "price_tag" && (
        <>
          <path d="M12.5 3H5a2 2 0 0 0-2 2v7.5l8.5 8.5a2 2 0 0 0 2.8 0l6.7-6.7a2 2 0 0 0 0-2.8L12.5 3z" />
          <circle cx="8" cy="8" r="1.6" fill={accent} stroke="none" />
        </>
      )}
      {name === "passengers" && (
        <>
          <circle cx="9.5" cy="8" r="3" />
          <path d="M3.5 19a6 6 0 0 1 12 0" />
          <circle cx="16.5" cy="9" r="2.2" strokeOpacity="0.65" />
          <path d="M17 14.2a4.5 4.5 0 0 1 3.5 4.3" strokeOpacity="0.65" />
        </>
      )}
      {name === "clock" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3.5 2" />
        </>
      )}
      {name === "search" && (
        <>
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="M15.5 15.5L20.5 20.5" />
          <circle cx="10.5" cy="10.5" r="2" fill={accent} stroke="none" />
        </>
      )}
      {name === "share" && (
        <>
          <path d="M4 13v5a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-5" />
          <path d="M12 3v12M7.5 7.5L12 3l4.5 4.5" stroke={accent} />
        </>
      )}
      {name === "line_chat" && (
        <>
          <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-3-.4-4.2-1L3 20.5l1.5-4.7A8.5 8.5 0 1 1 21 11.5z" />
          <circle cx="12" cy="11.5" r="2" fill={accent} stroke="none" />
        </>
      )}
      {name === "facebook" && (
        <>
          <circle cx="12" cy="12" r="9.5" fill="#EFF6FF" />
          <path d="M14.8 8h-1.4a2 2 0 0 0-2 2v11.3" strokeWidth="1.9" />
          <path d="M9.2 13.2h5" strokeWidth="1.9" />
        </>
      )}
      {name === "copy" && (
        <>
          <rect x="8.5" y="8.5" width="11.5" height="12" rx="2" />
          <path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2.5" />
        </>
      )}
      {name === "table" && (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <path d="M3 10h18M9 10v10" />
          <circle cx="6" cy="7" r="1.1" fill={accent} stroke="none" />
        </>
      )}
      {name === "check_circle" && (
        <>
          <circle cx="12" cy="12" r="9" fill="#DCFCE7" stroke={accent} />
          <path d="M8.5 12.2l2.3 2.3 4.7-4.8" />
        </>
      )}
      {name === "info" && (
        <>
          <circle cx="12" cy="12" r="9" fill="#E0F2FE" stroke="#38BDF8" />
          <path d="M12 11v5" />
          <circle cx="12" cy="8" r="1.1" fill={color} stroke="none" />
        </>
      )}
      {name === "warn" && (
        <>
          <path
            d="M10.3 3.9L2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"
            fill="#FEF3C7"
            stroke="#F59E0B"
          />
          <path d="M12 9v4" />
          <circle cx="12" cy="16.5" r="1" fill={color} stroke="none" />
        </>
      )}
      {name === "sync" && (
        <>
          <path d="M21 12a9 9 0 0 0-15.4-6.4L3 8" />
          <path d="M3 4v4h4" />
          <path d="M3 12a9 9 0 0 0 15.4 6.4L21 16" />
          <path d="M17 16h4v4" />
        </>
      )}
      {name === "bolt" && (
        <path
          d="M13 2L4.5 13h6l-1 9L19.5 11h-6L13 2z"
          fill={accent}
          fillOpacity="0.18"
          stroke={color}
        />
      )}
      {name === "swap" && (
        <>
          <path d="M7 16H3m0 0l3-3m-3 3l3 3" />
          <path d="M17 8h4m0 0l-3-3m3 3l-3 3" />
          <path d="M4 8h15M20 16H5" stroke={color} />
        </>
      )}
      {name === "radar" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4.5" strokeOpacity="0.45" />
          <path d="M12 12l5.5-5.5" stroke={accent} strokeWidth="2" />
          <circle cx="12" cy="12" r="1.8" fill={accent} stroke="none" />
        </>
      )}
      {name === "radar_plane" && (
        <>
          <circle
            cx="12"
            cy="12"
            r="9.5"
            fill="rgba(255,255,255,0.14)"
            stroke={color}
            strokeOpacity="0.65"
            strokeWidth="1.45"
          />
          <path
            d="M5.8 18.2C7.2 16.8 8.3 15.6 9.6 14.3"
            stroke={accent}
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="1.8 1.8"
          />
          <g transform="translate(1 -1) rotate(45 12 12)">
            <path
              d="M12 5.4c.7 0 1.1.9 1.1 2.1v2.6l4.4 2.7c.3.2.3.6 0 .9-.2.2-.5.2-.7.1l-3.7-1.3v2.8l1.6 1.1v.9L12 16.6l-2.7.7v-.9l1.6-1.1v-2.8l-3.7 1.3c-.2.1-.5.1-.7-.1-.3-.3-.3-.7 0-.9l4.4-2.7V7.5c0-1.2.4-2.1 1.1-2.1z"
              fill={color}
              stroke="none"
            />
          </g>
        </>
      )}
      {name === "radar_plane_light" && (
        <>
          <circle
            cx="12"
            cy="12"
            r="9.5"
            fill="#F0FDF4"
            stroke={color}
            strokeOpacity="0.24"
            strokeWidth="1.5"
          />
          <path
            d="M5.8 18.2C7.2 16.8 8.3 15.6 9.6 14.3"
            stroke={accent}
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="1.9 1.9"
          />
          <g transform="translate(1 -1) rotate(45 12 12)">
            <path
              d="M12 5.4c.7 0 1.1.9 1.1 2.1v2.6l4.4 2.7c.3.2.3.6 0 .9-.2.2-.5.2-.7.1l-3.7-1.3v2.8l1.6 1.1v.9L12 16.6l-2.7.7v-.9l1.6-1.1v-2.8l-3.7 1.3c-.2.1-.5.1-.7-.1-.3-.3-.3-.7 0-.9l4.4-2.7V7.5c0-1.2.4-2.1 1.1-2.1z"
              fill={color}
              stroke="none"
            />
          </g>
        </>
      )}
      {name === "bell_radar" && (
        <>
          <path d="M17 9.5a5 5 0 0 0-10 0c0 5.4-2.2 7.2-2.2 7.2h14.4S17 14.9 17 9.5Z" />
          <path d="M10.4 19.3a2 2 0 0 0 3.2 0" />
          <circle cx="17.5" cy="5.5" r="2.6" fill={accent} stroke="none" />
          <path d="M20.3 3.2a4.6 4.6 0 0 1 .9 3.6" stroke={accent} strokeWidth="1.7" />
        </>
      )}
      {name === "globe_flight" && (
        <>
          <circle cx="12" cy="12.5" r="8.5" fill="#F8FAFC" />
          <ellipse cx="12" cy="12.5" rx="3.8" ry="8.5" strokeOpacity="0.45" strokeWidth="1.4" />
          <path d="M4 12.5h16" strokeOpacity="0.45" strokeWidth="1.4" />
          <path
            d="M5.5 16.5C8.5 10.5 13 8.5 18.8 6.8"
            stroke={accent}
            strokeWidth="2"
            strokeDasharray="2.2 2"
          />
          <circle cx="19.2" cy="6.6" r="2.2" fill={accent} stroke="#FFFFFF" strokeWidth="1.1" />
        </>
      )}
    </svg>
  );
}

export function DropdownChevron({ size = 13 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0, display: "block" }}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}
