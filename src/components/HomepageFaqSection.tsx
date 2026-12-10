"use client";

import React, { useState } from "react";
import { trackEvent } from "@/lib/analytics";
import { HOMEPAGE_FAQ_ITEMS } from "@/lib/homepage-faq";
import type { LangCode } from "@/lib/types";

export function HomepageFaqSection({ lang }: { lang: LangCode }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const isTh = lang === "th";
  const isDe = lang === "de";

  const handleToggle = (idx: number, id: string) => {
    const nextOpen = openIndex === idx ? null : idx;
    setOpenIndex(nextOpen);
    if (nextOpen !== null) {
      trackEvent("faq_toggle", {
        faq_id: id,
        faq_index: idx + 1,
        language: lang,
      });
    }
  };

  return (
    <section
      aria-labelledby="homepage-faq-heading"
      style={{
        marginTop: 22,
        background: "#FFFFFF",
        border: "1px solid #E2E8F0",
        borderRadius: 16,
        padding: "24px 26px 18px",
        boxShadow: "0 2px 10px rgba(10, 25, 47, 0.03)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 14,
        }}
      >
        <div>
          <h2
            id="homepage-faq-heading"
            style={{
              margin: "0 0 4px",
              fontSize: "1.12rem",
              fontWeight: 800,
              color: "#0A192F",
            }}
          >
            {isTh
              ? "คำถามที่พบบ่อยเกี่ยวกับ FareTarget (FAQ)"
              : isDe
                ? "Häufig gestellte Fragen zu FareTarget (FAQ)"
                : "Frequently Asked Questions (FAQ)"}
          </h2>
          <p style={{ margin: 0, fontSize: "0.84rem", color: "#64748B" }}>
            {isTh
              ? "วิธีสแกนตั๋วหลายเมือง เปรียบเทียบสนามบิน (BKK / DMK) และการจองผ่านพาร์ทเนอร์อย่างปลอดภัย"
              : isDe
                ? "So funktionieren Multi-Airport-Suche, DACH-Flughafen-Vergleich und Weiterleitung an Buchungspartner."
                : "How multi-city scanning, BKK vs DMK comparison, and safe partner booking work on FareTarget."}
          </p>
        </div>
      </div>

      <div>
        {HOMEPAGE_FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIndex === idx;
          const question = isTh ? item.questionTh : isDe ? item.questionDe : item.questionEn;
          const lead = isTh ? item.leadTh : isDe ? item.leadDe : item.leadEn;
          const body = isTh ? item.bodyTh : isDe ? item.bodyDe : item.bodyEn;
          const bullets = isTh ? item.bulletsTh : isDe ? item.bulletsDe : item.bulletsEn;
          const chips = isTh ? item.chipsTh : isDe ? item.chipsDe : item.chipsEn;

          return (
            <div
              key={item.id}
              style={
                isOpen
                  ? {
                      background: "#F8FAFC",
                      borderRadius: 10,
                      padding: "14px 16px",
                      marginTop: idx === 0 ? 0 : 6,
                      marginBottom: 6,
                      borderTop: "2px solid #0284C7",
                      borderLeft: "1px solid #E2E8F0",
                      borderRight: "1px solid #E2E8F0",
                      borderBottom: "1px solid #E2E8F0",
                    }
                  : {
                      borderTop: idx === 0 ? "2px solid #0284C7" : "1px solid #E2E8F0",
                      padding: "2px 4px",
                    }
              }
            >
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`faq-panel-${item.id}`}
                onClick={() => handleToggle(idx, item.id)}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 14,
                  background: "transparent",
                  border: "none",
                  padding: isOpen ? 0 : "12px 2px",
                  textAlign: "left",
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                <span
                  style={{
                    fontSize: "0.91rem",
                    fontWeight: 700,
                    color: isOpen ? "#0284C7" : "#0A192F",
                    lineHeight: 1.45,
                  }}
                >
                  {question}
                </span>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke={isOpen ? "#0284C7" : "#475569"}
                  strokeWidth={isOpen ? "2.4" : "2.1"}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  style={{
                    flexShrink: 0,
                    transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                    transition: "transform 0.16s ease",
                  }}
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {isOpen && (
                <div
                  id={`faq-panel-${item.id}`}
                  style={{
                    marginTop: 10,
                    fontSize: "0.86rem",
                    lineHeight: 1.65,
                    color: "#334155",
                  }}
                >
                  <p style={{ margin: "0 0 6px" }}>
                    <strong style={{ color: "#0A192F" }}>{lead}</strong> {body}
                  </p>

                  {bullets && bullets.length > 0 && (
                    <ul style={{ margin: "6px 0 2px", paddingLeft: 20 }}>
                      {bullets.map((b, bIdx) => (
                        <li key={bIdx} style={{ marginBottom: 4 }}>
                          {b}
                        </li>
                      ))}
                    </ul>
                  )}

                  {chips && chips.length > 0 && (
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 8,
                        marginTop: 10,
                      }}
                    >
                      {chips.map((chip, cIdx) => (
                        <span
                          key={cIdx}
                          style={{
                            background: "#ECFDF5",
                            color: "#047857",
                            border: "1px solid #A7F3D0",
                            fontSize: "0.73rem",
                            fontWeight: 700,
                            padding: "3px 10px",
                            borderRadius: 9999,
                          }}
                        >
                          {chip}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
