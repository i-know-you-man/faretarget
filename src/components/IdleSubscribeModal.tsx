"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { isAdminPath, trackEvent } from "@/lib/analytics";

const IDLE_TRIGGER_MS = 3 * 60 * 1000; // 3 minutes without scrolling or input
const ACTIVITY_THROTTLE_MS = 1000;
const DISMISS_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const STORAGE_SUBSCRIBED_KEY = "ft_sub_status";
const STORAGE_DISMISSED_AT_KEY = "ft_sub_dismissed_at";

const COPY = {
  th: {
    badge: "FareTarget Price Radar",
    headline: "ยังลังเลเรื่องราคาตั๋วอยู่ไหม?",
    subheadline:
      "ฝากอีเมลไว้ เราคัดเฉพาะดีลตั๋วเครื่องบินราคาพิเศษส่งตรงถึงคุณทันที",
    placeholder: "กรอกอีเมลของคุณ (เช่น name@gmail.com)",
    submitCta: "ส่งดีลราคาถูกให้ฉัน",
    submittingCta: "กำลังบันทึก...",
    trustNote: "ไม่มีสแปม • ยกเลิกได้ทุกเมื่อ",
    dismissLink: "ไม่เป็นไร ขอบคุณ",
    invalidEmail: "กรุณากรอกอีเมลให้ถูกต้อง (เช่น name@gmail.com)",
    successTitle: "สมัครรับดีลสำเร็จ!",
    successDesc: "รอรับสรุปตั๋วราคาคุ้มสุดในกล่องจดหมายได้เลย",
    closeLabel: "ปิดหน้าต่างสมัครรับดีล",
  },
  en: {
    badge: "FareTarget Price Radar",
    headline: "Still deciding on flight prices?",
    subheadline:
      "Leave your email for hand-picked flight deals and fare drops delivered straight to you.",
    placeholder: "Enter your email (e.g. name@gmail.com)",
    submitCta: "Send Me Cheap Flight Deals",
    submittingCta: "Saving...",
    trustNote: "No spam • Unsubscribe anytime",
    dismissLink: "No thanks",
    invalidEmail: "Please enter a valid email address.",
    successTitle: "You're subscribed!",
    successDesc: "Watch your inbox for our best flight deals.",
    closeLabel: "Close subscription modal",
  },
  de: {
    badge: "FareTarget Preis-Radar",
    headline: "Noch unsicher beim richtigen Flugpreis?",
    subheadline:
      "Hinterlasse deine E-Mail für ausgewählte Flug-Deals und Preisrückgänge ab DACH.",
    placeholder: "Deine E-Mail-Adresse (z. B. name@beispiel.de)",
    submitCta: "Flug-Deals per E-Mail erhalten",
    submittingCta: "Wird gespeichert...",
    trustNote: "Kein Spam • Jederzeit abbestellbar",
    dismissLink: "Nein, danke",
    invalidEmail: "Bitte eine gültige E-Mail-Adresse eingeben.",
    successTitle: "Erfolgreich angemeldet!",
    successDesc: "Die besten Flugtarife landen bald direkt in deinem Postfach.",
    closeLabel: "Anmeldefenster schließen",
  },
} as const;

function resolveActiveLang(): "th" | "en" | "de" {
  if (typeof window === "undefined") return "th";
  try {
    const p = window.location.pathname || "/";
    if (p === "/de" || p.startsWith("/de/")) return "de";
    const sp = new URLSearchParams(window.location.search);
    const qLang = (sp.get("lang") || "").toLowerCase();
    if (qLang === "en" || qLang === "th" || qLang === "de") return qLang;
    const docLang = (document.documentElement.lang || "").toLowerCase();
    if (docLang.startsWith("de")) return "de";
    if (docLang.startsWith("en")) return "en";
  } catch {
    // Fallback to Thai default
  }
  return "th";
}

function shouldSuppressModal(): boolean {
  if (typeof window === "undefined") return true;
  try {
    if (window.localStorage.getItem(STORAGE_SUBSCRIBED_KEY) === "subscribed") {
      return true;
    }
    const rawDismissed = window.localStorage.getItem(STORAGE_DISMISSED_AT_KEY);
    if (rawDismissed) {
      const ts = Number(rawDismissed);
      if (Number.isFinite(ts) && Date.now() - ts < DISMISS_COOLDOWN_MS) {
        return true;
      }
    }
  } catch {
    // Allow modal if storage is restricted
  }
  return false;
}

export function IdleSubscribeModal() {
  const pathname = usePathname() || "/";
  const isDisabledRoute = isAdminPath(pathname);

  const [isOpen, setIsOpen] = useState(false);
  const [lang, setLang] = useState<"th" | "en" | "de">("th");
  const [email, setEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const timerRef = useRef<number | null>(null);
  const autoCloseRef = useRef<number | null>(null);
  const lastActivityCheckRef = useRef<number>(0);
  const hasTriggeredRef = useRef<boolean>(false);
  const openedAtRef = useRef<number>(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const clearIdleTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const dismissModal = useCallback(
    (method: "close_btn" | "skip_link" | "backdrop" | "escape" | "auto_after_success") => {
      setIsOpen(false);
      if (autoCloseRef.current !== null) {
        window.clearTimeout(autoCloseRef.current);
        autoCloseRef.current = null;
      }
      if (method !== "auto_after_success") {
        try {
          window.localStorage.setItem(STORAGE_DISMISSED_AT_KEY, String(Date.now()));
        } catch {
          // Ignore storage error
        }
        trackEvent("email_subscribe_dismiss", {
          page_path: pathname,
          method,
        });
      }
    },
    [pathname]
  );

  // Idle 3-minute listener (resets on scroll, pointer move, keyboard, touch, click)
  useEffect(() => {
    if (typeof window === "undefined" || isDisabledRoute) return;
    if (hasTriggeredRef.current || shouldSuppressModal()) return;

    const scheduleTimer = () => {
      clearIdleTimer();
      if (document.visibilityState !== "visible") return;
      if (hasTriggeredRef.current || shouldSuppressModal()) return;

      timerRef.current = window.setTimeout(() => {
        if (document.visibilityState !== "visible") return;
        if (hasTriggeredRef.current || shouldSuppressModal()) return;
        if (document.querySelector('[aria-modal="true"]')) return;

        hasTriggeredRef.current = true;
        openedAtRef.current = Date.now();
        const activeLang = resolveActiveLang();
        setLang(activeLang);
        setErrorMsg("");
        setIsSuccess(false);
        setIsOpen(true);

        trackEvent("email_subscribe_impression", {
          page_path: pathname,
          language: activeLang,
          trigger: "idle_3m",
        });
      }, IDLE_TRIGGER_MS);
    };

    const handleActivity = () => {
      const now = Date.now();
      if (now - lastActivityCheckRef.current < ACTIVITY_THROTTLE_MS) return;
      lastActivityCheckRef.current = now;
      if (!hasTriggeredRef.current) {
        scheduleTimer();
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        if (!hasTriggeredRef.current) {
          scheduleTimer();
        }
      } else {
        clearIdleTimer();
      }
    };

    scheduleTimer();

    const events: Array<keyof WindowEventMap> = [
      "scroll",
      "mousemove",
      "keydown",
      "touchstart",
      "click",
      "wheel",
    ];
    for (const ev of events) {
      window.addEventListener(ev, handleActivity, { passive: true });
    }
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearIdleTimer();
      for (const ev of events) {
        window.removeEventListener(ev, handleActivity);
      }
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [clearIdleTimer, isDisabledRoute, pathname]);

  // Desktop-only auto-focus + Escape key listener when open
  useEffect(() => {
    if (!isOpen) return;

    if (window.innerWidth >= 768 && !isSuccess) {
      const focusTimer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 120);
      return () => window.clearTimeout(focusTimer);
    }
    return undefined;
  }, [isOpen, isSuccess]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        dismissModal(isSuccess ? "auto_after_success" : "escape");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dismissModal, isOpen, isSuccess]);

  useEffect(() => {
    return () => {
      if (autoCloseRef.current !== null) {
        window.clearTimeout(autoCloseRef.current);
      }
    };
  }, []);

  if (isDisabledRoute || !isOpen) return null;

  const copy = COPY[lang];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isSuccess) return;

    const trimmed = email.trim().toLowerCase();
    const quickRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!quickRegex.test(trimmed)) {
      setErrorMsg(copy.invalidEmail);
      return;
    }

    setErrorMsg("");
    setIsSubmitting(true);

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
          lang,
          sourcePath: pathname,
          visitorId,
          company: honeypot,
          openedAt: openedAtRef.current,
        }),
      });

      const data = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!resp.ok || !data.ok) {
        setErrorMsg(data.error || copy.invalidEmail);
        setIsSubmitting(false);
        return;
      }

      try {
        window.localStorage.setItem(STORAGE_SUBSCRIBED_KEY, "subscribed");
      } catch {
        // Ignore storage error
      }

      setIsSuccess(true);
      setIsSubmitting(false);

      trackEvent("email_subscribe_submit", {
        page_path: pathname,
        language: lang,
        trigger: "idle_3m",
      });

      autoCloseRef.current = window.setTimeout(() => {
        dismissModal("auto_after_success");
      }, 2600);
    } catch {
      setErrorMsg(
        lang === "th"
          ? "การเชื่อมต่อขัดข้อง กรุณาลองใหม่อีกครั้ง"
          : lang === "de"
            ? "Netzwerkfehler. Bitte erneut versuchen."
            : "Network error. Please try again."
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="ta-sub-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ft-sub-title"
      onClick={() => dismissModal(isSuccess ? "auto_after_success" : "backdrop")}
    >
      <div className="ta-sub-card" onClick={(e) => e.stopPropagation()}>
        {/* Aura Header */}
        <div className="ta-sub-header">
          <div style={{ minWidth: 0 }}>
            <div className="ta-sub-badge">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#36CE66"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 12v.01" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M8.46 15.54a5 5 0 0 1 0-7.07" />
                <path d="M4.93 19.07a10 10 0 0 1 0-14.14" />
              </svg>
              <span>{copy.badge}</span>
            </div>
            <h2 id="ft-sub-title" className="ta-sub-title">
              {copy.headline}
            </h2>
          </div>

          <button
            type="button"
            className="ta-sub-close"
            aria-label={copy.closeLabel}
            onClick={() => dismissModal(isSuccess ? "auto_after_success" : "close_btn")}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="ta-sub-body">
          {isSuccess ? (
            <div className="ta-sub-success">
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#16A34A"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{ flexShrink: 0 }}
              >
                <circle cx="12" cy="12" r="9" />
                <path d="m9 12 2 2 4-4" />
              </svg>
              <div>
                <div style={{ fontSize: "0.98rem", fontWeight: 800, color: "#047857" }}>
                  {copy.successTitle}
                </div>
                <div style={{ fontSize: "0.84rem", color: "#475569", marginTop: 3, lineHeight: 1.45 }}>
                  {copy.successDesc}
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <p className="ta-sub-desc">{copy.subheadline}</p>

              {/* Hidden Honeypot for automated form bots */}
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
                  left: "-9999px",
                  width: 1,
                  height: 1,
                  opacity: 0,
                  pointerEvents: "none",
                }}
              />

              <div className="ta-sub-input-wrap">
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  style={{ flexShrink: 0 }}
                >
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>
                <input
                  ref={inputRef}
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errorMsg) setErrorMsg("");
                  }}
                  placeholder={copy.placeholder}
                  className="ta-sub-input"
                  aria-invalid={Boolean(errorMsg)}
                />
              </div>

              {errorMsg && (
                <div className="ta-sub-error" role="alert">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="ta-sub-cta"
              >
                {isSubmitting ? copy.submittingCta : copy.submitCta}
              </button>

              <div className="ta-sub-footer">
                <span>{copy.trustNote}</span>
                <button
                  type="button"
                  onClick={() => dismissModal("skip_link")}
                  className="ta-sub-skip"
                >
                  {copy.dismissLink}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
