"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  trackEmailSubscribeError,
  trackEmailSubscribeSubmit,
  trackEmailSubscribeSuccess,
  trackLineOaClick,
} from "@/lib/analytics";

export type SubscribeRegion = "all" | "jp" | "kr" | "vn" | "th" | "eu_other";
export type SubscribeSourcePage = "home" | "route_guide" | "blog";

interface EmailSubscribeWidgetProps {
  sourcePage: SubscribeSourcePage;
  defaultRegion?: SubscribeRegion;
  locale?: "th" | "en" | "de";
}

const REGION_OPTIONS: Array<{
  value: SubscribeRegion;
  labelTh: string;
  labelEn: string;
  labelDe: string;
}> = [
  { value: "all", labelTh: "ทุกโซน (All Regions)", labelEn: "All Regions", labelDe: "Alle Regionen" },
  { value: "jp", labelTh: "ญี่ปุ่น (Japan)", labelEn: "Japan", labelDe: "Japan" },
  { value: "kr", labelTh: "เกาหลีใต้ (South Korea)", labelEn: "South Korea", labelDe: "Südkorea" },
  { value: "vn", labelTh: "เวียดนาม (Vietnam)", labelEn: "Vietnam", labelDe: "Vietnam" },
  { value: "th", labelTh: "เที่ยวไทย (Domestic Thailand)", labelEn: "Domestic Thailand", labelDe: "Thailand" },
  { value: "eu_other", labelTh: "ยุโรป / อื่นๆ (Europe & Others)", labelEn: "Europe & Others", labelDe: "Europa & Weitere" },
];

const COPY = {
  th: {
    title: "รับแจ้งเตือนตั๋วโปรตามโซนที่คุณสนใจ",
    subtitle: "เลือกโซนที่อยากไป เราคัดดีลตรงใจส่งให้ถึงอีเมล",
    regionAria: "เลือกโซนปลายทางที่สนใจ",
    emailPlaceholder: "กรอกอีเมลของคุณ...",
    cta: "รับแจ้งเตือนตั๋วถูก ↗",
    submitting: "กำลังบันทึก...",
    invalidEmail: "กรุณากรอกอีเมลให้ถูกต้อง (เช่น name@gmail.com)",
    networkError: "การเชื่อมต่อขัดข้อง กรุณาลองใหม่อีกครั้ง",
    successNew: "สมัครรับแจ้งเตือนเรียบร้อยแล้ว! รอรับดีลตั๋วโปรในอีเมลได้เลย",
    successUpdated: "อัปเดตโซนความสนใจของอีเมลนี้เรียบร้อยแล้ว!",
    linePrefix: "หรือรับแจ้งเตือนไวกว่าผ่าน",
    lineCta: "LINE OA",
  },
  en: {
    title: "Get Flight Deal Alerts by Region",
    subtitle: "Pick your preferred region and get hand-picked fare drops by email.",
    regionAria: "Select preferred travel region",
    emailPlaceholder: "Enter your email...",
    cta: "Get Deal Alerts ↗",
    submitting: "Saving...",
    invalidEmail: "Please enter a valid email address.",
    networkError: "Network error. Please try again.",
    successNew: "You're subscribed! Watch your inbox for curated fare drops.",
    successUpdated: "Updated your preferred region for this email!",
    linePrefix: "Or get faster deal alerts via",
    lineCta: "LINE OA",
  },
  de: {
    title: "Flug-Preisalarme nach Zielregion erhalten",
    subtitle: "Wähle deine Wunschregion und erhalte kuratierte Tarif-Drops bequem per E-Mail.",
    regionAria: "Bevorzugte Reiseregion auswählen",
    emailPlaceholder: "E-Mail-Adresse eingeben...",
    cta: "Preisalarm aktivieren ↗",
    submitting: "Wird gespeichert...",
    invalidEmail: "Bitte eine gültige E-Mail-Adresse eingeben.",
    networkError: "Netzwerkfehler. Bitte erneut versuchen.",
    successNew: "Erfolgreich angemeldet! Wir informieren dich über starke Tarif-Drops.",
    successUpdated: "Deine bevorzugte Zielregion wurde aktualisiert!",
    linePrefix: "Oder über LINE OA folgen:",
    lineCta: "LINE OA",
  },
} as const;

export function mapDestinationToSubscribeRegion(
  destCode?: string | null,
  slug?: string | null
): SubscribeRegion {
  const code = String(destCode || "").trim().toUpperCase();
  const s = String(slug || "").trim().toLowerCase();

  if (
    /^(JP|TYO|NRT|HND|OSA|KIX|ITM|FUK|CTS|SPK|OKA|NGO|SDJ|KOJ)$/.test(code) ||
    /(tokyo|osaka|japan|sapporo|fukuoka|okinawa|nagoya|tyo|kix|nrt)/.test(s)
  ) {
    return "jp";
  }
  if (
    /^(KR|SEL|ICN|GMP|PUS|CJU|TAE)$/.test(code) ||
    /(seoul|korea|busan|jeju|icn|pus)/.test(s)
  ) {
    return "kr";
  }
  if (
    /^(VN|HAN|SGN|DAD|PQC|CXR|HPH)$/.test(code) ||
    /(vietnam|hanoi|ho-chi-minh|saigon|da-nang|phu-quoc|han|sgn|dad)/.test(s)
  ) {
    return "vn";
  }
  if (
    /^(TH|CNX|HKT|KBV|HDY|USM|CEI|UTH|KKC|BKK|DMK)$/.test(code) ||
    /(chiang-mai|phuket|krabi|samui|hat-yai|thailand|cnx|hkt|kbv)/.test(s)
  ) {
    return "th";
  }
  if (
    /^(PAR|CDG|ORY|LON|LHR|LGW|FRA|MUC|AMS|FCO|MIL|ZRH|BCN|MAD|IST|SYD|MEL|EU)$/.test(code) ||
    /(paris|london|europe|france|uk|germany|italy|swiss|switzerland|australia|cdg|lhr)/.test(s)
  ) {
    return "eu_other";
  }
  return "all";
}

function buildLineOaWidgetUrl(): string {
  const base = (process.env.NEXT_PUBLIC_LINE_OA_URL || "https://lin.ee/ZDP8erz").trim();
  try {
    const u = new URL(base);
    u.searchParams.set("utm_source", "website");
    u.searchParams.set("utm_medium", "subscribe_widget");
    u.searchParams.set("utm_campaign", "line_oa_alt");
    return u.toString();
  } catch {
    const sep = base.includes("?") ? "&" : "?";
    return `${base}${sep}utm_source=website&utm_medium=subscribe_widget&utm_campaign=line_oa_alt`;
  }
}

export function EmailSubscribeWidget({
  sourcePage,
  defaultRegion = "all",
  locale = "th",
}: EmailSubscribeWidgetProps) {
  const pathname = usePathname() || "/";
  const lang: "th" | "en" | "de" =
    locale === "de" ? "de" : locale === "en" ? "en" : "th";
  const copy = COPY[lang];

  const [region, setRegion] = useState<SubscribeRegion>(defaultRegion);
  const [email, setEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const mountedAtRef = useRef<number>(Date.now());
  const utmRef = useRef<{
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
  }>({});

  useEffect(() => {
    setRegion(defaultRegion);
  }, [defaultRegion]);

  useEffect(() => {
    mountedAtRef.current = Date.now();
    try {
      const mq = window.matchMedia("(max-width: 768px)");
      setIsMobile(mq.matches);
      const onChange = (ev: MediaQueryListEvent) => setIsMobile(ev.matches);
      mq.addEventListener("change", onChange);

      const sp = new URLSearchParams(window.location.search);
      const utm_source = sp.get("utm_source")?.trim() || undefined;
      const utm_medium = sp.get("utm_medium")?.trim() || undefined;
      const utm_campaign = sp.get("utm_campaign")?.trim() || undefined;
      utmRef.current = { utm_source, utm_medium, utm_campaign };

      return () => mq.removeEventListener("change", onChange);
    } catch {
      // Ignore query/matchMedia error
    }
    return undefined;
  }, []);

  const lineOaHref = useMemo(() => buildLineOaWidgetUrl(), []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmed = email.trim().toLowerCase();
    const quickRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!quickRegex.test(trimmed)) {
      setStatusMessage({ type: "error", text: copy.invalidEmail });
      trackEmailSubscribeError({
        preferredRegion: region,
        sourcePage,
        pagePath: pathname,
        language: lang === "th" ? "th" : "en",
        errorReason: "invalid_email_client",
      });
      return;
    }

    setStatusMessage(null);
    setIsSubmitting(true);

    trackEmailSubscribeSubmit({
      preferredRegion: region,
      sourcePage,
      pagePath: pathname,
      language: lang === "th" ? "th" : "en",
      trigger: "smart_deal_alert",
    });

    let visitorId = "";
    try {
      visitorId = window.localStorage.getItem("ft_vid") || "";
    } catch {
      // Ignore storage error
    }

    try {
      const resp = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmed,
          preferred_region: region,
          source_page: sourcePage,
          source_path: pathname,
          locale: lang,
          lang,
          utm_source: utmRef.current.utm_source,
          utm_medium: utmRef.current.utm_medium,
          utm_campaign: utmRef.current.utm_campaign,
          visitorId,
          company: honeypot,
          openedAt: mountedAtRef.current,
        }),
      });

      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        alreadySubscribed?: boolean;
        error?: string;
      };

      if (!resp.ok || !data.ok) {
        const errText = data.error || copy.invalidEmail;
        setStatusMessage({ type: "error", text: errText });
        setIsSubmitting(false);
        trackEmailSubscribeError({
          preferredRegion: region,
          sourcePage,
          pagePath: pathname,
          language: lang === "th" ? "th" : "en",
          errorReason: `api_${resp.status}`,
        });
        return;
      }

      try {
        window.localStorage.setItem("ft_sub_status", "subscribed");
      } catch {
        // Ignore storage error
      }

      const isUpdated = Boolean(data.alreadySubscribed);
      setStatusMessage({
        type: "success",
        text: isUpdated ? copy.successUpdated : copy.successNew,
      });
      setIsSubmitting(false);

      trackEmailSubscribeSuccess({
        preferredRegion: region,
        sourcePage,
        pagePath: pathname,
        language: lang === "th" ? "th" : "en",
        alreadySubscribed: isUpdated,
      });
    } catch {
      setStatusMessage({ type: "error", text: copy.networkError });
      setIsSubmitting(false);
      trackEmailSubscribeError({
        preferredRegion: region,
        sourcePage,
        pagePath: pathname,
        language: lang === "th" ? "th" : "en",
        errorReason: "network_error",
      });
    }
  };

  return (
    <section
      className="ta-sub-widget"
      aria-label={copy.title}
      data-source-page={sourcePage}
    >
      <style>{`
        .ta-sub-widget {
          margin: 24px 0;
          background: linear-gradient(135deg, #FFFFFF 0%, #F8FAFC 100%);
          border: 1px solid #E2E8F0;
          border-radius: 16px;
          padding: 20px 22px;
          box-shadow: 0 4px 18px rgba(10, 25, 47, 0.04);
        }
        .ta-sub-grid {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          flex-wrap: wrap;
        }
        .ta-sub-left {
          display: flex;
          align-items: flex-start;
          gap: 13px;
          flex: 1 1 260px;
          min-width: 0;
        }
        .ta-sub-icon {
          width: 40px;
          height: 40px;
          border-radius: 11px;
          background: #EFF6FF;
          border: 1px solid #DBEAFE;
          color: #0A192F;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .ta-sub-title {
          margin: 0;
          font-size: 1.02rem;
          font-weight: 800;
          color: #0A192F;
          line-height: 1.35;
        }
        .ta-sub-desc {
          margin: 4px 0 0;
          font-size: 0.85rem;
          color: #475569;
          line-height: 1.5;
        }
        .ta-sub-right {
          flex: 1.25 1 380px;
          min-width: 0;
        }
        .ta-sub-form {
          display: flex;
          align-items: stretch;
          gap: 8px;
          flex-wrap: wrap;
        }
        .ta-sub-select {
          height: 42px;
          border-radius: 10px;
          border: 1px solid #CBD5E1;
          background: #FFFFFF;
          color: #0F172A;
          font-size: 0.86rem;
          font-weight: 600;
          padding: 0 10px;
          flex: 0 1 175px;
          min-width: 145px;
          outline: none;
        }
        .ta-sub-select:focus,
        .ta-sub-input:focus {
          border-color: #0A192F;
          box-shadow: 0 0 0 2px rgba(10, 25, 47, 0.1);
        }
        .ta-sub-input {
          height: 42px;
          border-radius: 10px;
          border: 1px solid #CBD5E1;
          background: #FFFFFF;
          color: #0F172A;
          font-size: 0.88rem;
          padding: 0 12px;
          flex: 1 1 180px;
          min-width: 160px;
          outline: none;
        }
        .ta-sub-btn {
          height: 42px;
          border-radius: 10px;
          border: none;
          background: #0A192F;
          color: #FFFFFF;
          font-size: 0.86rem;
          font-weight: 700;
          padding: 0 16px;
          cursor: pointer;
          white-space: nowrap;
          transition: background-color 0.15s ease, opacity 0.15s ease;
        }
        .ta-sub-btn:hover:not(:disabled) {
          background: #1E293B;
        }
        .ta-sub-btn:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }
        .ta-sub-line-row {
          margin-top: 9px;
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 6px;
          font-size: 0.8rem;
          color: #64748B;
        }
        .ta-sub-line-link {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          color: #047857;
          font-weight: 700;
          text-decoration: none;
          padding: 6px 10px;
          border-radius: 9px;
          touch-action: manipulation;
          -webkit-tap-highlight-color: rgba(4, 120, 87, 0.14);
          cursor: pointer;
        }
        .ta-sub-line-link:hover {
          text-decoration: underline;
        }
        @media (max-width: 640px) {
          .ta-sub-widget {
            padding: 16px;
          }
          .ta-sub-select,
          .ta-sub-input,
          .ta-sub-btn {
            width: 100%;
            flex: 1 1 100%;
          }
          .ta-sub-line-row {
            margin-top: 10px;
            justify-content: stretch;
          }
          .ta-sub-line-link {
            width: 100%;
            min-height: 44px;
            justify-content: center;
            background: #ECFDF5;
            border: 1px solid #A7F3D0;
            padding: 10px 14px;
          }
        }
      `}</style>

      <div className="ta-sub-grid">
        <div className="ta-sub-left">
          <span className="ta-sub-icon" aria-hidden="true">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
          </span>
          <div>
            <h3 className="ta-sub-title">{copy.title}</h3>
            <p className="ta-sub-desc">{copy.subtitle}</p>
          </div>
        </div>

        <div className="ta-sub-right">
          <form className="ta-sub-form" onSubmit={handleSubmit} noValidate>
            <input
              type="text"
              name="company"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              style={{
                position: "absolute",
                left: -9999,
                width: 1,
                height: 1,
                opacity: 0,
                pointerEvents: "none",
              }}
            />
            <select
              className="ta-sub-select"
              value={region}
              onChange={(e) => setRegion(e.target.value as SubscribeRegion)}
              aria-label={copy.regionAria}
              disabled={isSubmitting}
            >
              {REGION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {lang === "de" ? opt.labelDe : lang === "en" ? opt.labelEn : opt.labelTh}
                </option>
              ))}
            </select>

            <input
              type="email"
              className="ta-sub-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={copy.emailPlaceholder}
              aria-label={copy.emailPlaceholder}
              required
              disabled={isSubmitting}
            />

            <button
              type="submit"
              className="ta-sub-btn"
              disabled={isSubmitting}
            >
              {isSubmitting ? copy.submitting : copy.cta}
            </button>
          </form>

          {statusMessage && (
            <div
              role="status"
              style={{
                marginTop: 8,
                fontSize: "0.82rem",
                fontWeight: 600,
                color: statusMessage.type === "success" ? "#047857" : "#DC2626",
              }}
            >
              {statusMessage.text}
            </div>
          )}

          <div className="ta-sub-line-row">
            <a
              href={lineOaHref}
              target={isMobile ? undefined : "_blank"}
              rel={isMobile ? undefined : "noopener noreferrer"}
              className="ta-sub-line-link"
              onClick={() => trackLineOaClick({ placement: "subscribe_widget" })}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="#06C755"
                aria-hidden="true"
              >
                <path d="M12 2C6.48 2 2 5.93 2 10.77c0 4.34 3.55 7.98 8.35 8.66.33.07.77.22.88.5.1.26.07.66.03.92l-.14.86c-.04.26-.2 1.01.88.55 1.08-.46 5.83-3.43 7.96-5.88C21.38 14.77 22 12.86 22 10.77 22 5.93 17.52 2 12 2z" />
              </svg>
              <span>
                {copy.linePrefix} {copy.lineCta}
              </span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
