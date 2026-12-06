"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BrandIcon } from "@/components/BrandIcons";
import { TrackedLineOaLink } from "@/components/TrackedLinks";

interface ContactTopic {
  id: string;
  label: string;
  emailSubject: string;
  emailBodyHint: string;
}

const CONTACT_TOPICS: ContactTopic[] = [
  {
    id: "support",
    label: "ปัญหาการใช้งาน",
    emailSubject: "[FareTarget] สอบถาม / แจ้งปัญหาการใช้งาน",
    emailBodyHint: "สวัสดีทีมงาน FareTarget ต้องการสอบถามหรือแจ้งปัญหาการใช้งานดังนี้:\n\n- เส้นทาง/หน้าเว็บที่พบปัญหา:\n- รายละเอียด:\n",
  },
  {
    id: "data",
    label: "แจ้งดีล / ข้อมูลผิด",
    emailSubject: "[FareTarget] แจ้งแก้ไขข้อมูล / ราคาตั๋ว",
    emailBodyHint: "สวัสดีทีมงาน FareTarget พบข้อมูลเส้นทางหรือราคาที่ควรตรวจสอบ:\n\n- ลิงก์หรือเส้นทาง:\n- ข้อมูลที่พบ:\n",
  },
  {
    id: "partner",
    label: "ติดต่อโฆษณา / Partner",
    emailSubject: "[FareTarget] ติดต่อลงโฆษณา / ความร่วมมือทางธุรกิจ",
    emailBodyHint: "สวัสดีทีมงาน FareTarget ต้องการติดต่อสอบถามด้านโฆษณาหรือพันธมิตร:\n\n- องค์กร/แบรนด์:\n- รายละเอียด:\n",
  },
];

interface ContactConciergeProps {
  supportEmail?: string;
  lineOaId?: string;
  lineOaUrl?: string;
}

export function ContactConcierge({
  supportEmail = "support@faretarget.com",
  lineOaId = "@463fiumb",
  lineOaUrl = "https://lin.ee/ZDP8erz",
}: ContactConciergeProps) {
  const [selectedId, setSelectedId] = useState<string>(CONTACT_TOPICS[0].id);
  const [copiedKey, setCopiedKey] = useState<"email" | "line" | null>(null);

  const activeTopic =
    CONTACT_TOPICS.find((t) => t.id === selectedId) ?? CONTACT_TOPICS[0];

  const mailtoHref = `mailto:${supportEmail}?subject=${encodeURIComponent(
    activeTopic.emailSubject
  )}&body=${encodeURIComponent(activeTopic.emailBodyHint)}`;

  const handleCopy = async (value: string, key: "email" | "line") => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <p style={{ margin: 0, color: "#475569", fontSize: "0.95rem", lineHeight: 1.65 }}>
        หากพบปัญหาในการค้นหาตั๋ว ข้อมูลบทความไม่ถูกต้อง หรือต้องการติดต่อประสานงานด้านโฆษณาและพันธมิตร
        สามารถเลือกหัวข้อด้านล่างเพื่อติดต่อทีมงาน <strong>FareTarget</strong> ได้ทันทีผ่าน{" "}
        <strong>LINE Official Account</strong> หรือ <strong>อีเมล</strong>
      </p>

      {/* Step 1: Concierge Topic Chips */}
      <div>
        <div
          style={{
            fontSize: "0.86rem",
            fontWeight: 800,
            color: "#0A192F",
            marginBottom: 10,
          }}
        >
          1. เลือกหัวข้อที่ต้องการติดต่อ
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {CONTACT_TOPICS.map((topic) => {
            const isActive = topic.id === activeTopic.id;
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => setSelectedId(topic.id)}
                style={{
                  fontFamily: "inherit",
                  fontSize: "0.84rem",
                  fontWeight: 700,
                  padding: "8px 15px",
                  borderRadius: 9999,
                  cursor: "pointer",
                  border: isActive ? "1.5px solid #0A192F" : "1.5px solid #CBD5E1",
                  background: isActive ? "#0A192F" : "#FFFFFF",
                  color: isActive ? "#FFFFFF" : "#334155",
                  transition: "all 0.15s ease",
                }}
              >
                {topic.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Concierge Contact Channel Rows */}
      <div>
        <div
          style={{
            fontSize: "0.86rem",
            fontWeight: 800,
            color: "#0A192F",
            marginBottom: 10,
          }}
        >
          2. เลือกช่องทางติดต่อทีมงาน
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {/* LINE Official Account Banner */}
          <div
            style={{
              background: "#ECFDF5",
              border: "1.5px solid #A7F3D0",
              borderRadius: 16,
              padding: "16px 18px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 14,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 220, flex: 1 }}>
              <span
                style={{
                  width: 44,
                  height: 44,
                  minWidth: 44,
                  borderRadius: 12,
                  background: "#06C755",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 4px 12px rgba(6, 199, 85, 0.25)",
                }}
              >
                <BrandIcon name="line_chat" size={22} color="#FFFFFF" accent="#FFFFFF" />
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ fontSize: "0.96rem", color: "#047857" }}>
                    LINE Official Account ({lineOaId})
                  </strong>
                  <span
                    style={{
                      fontSize: "0.72rem",
                      fontWeight: 800,
                      background: "#D1FAE5",
                      color: "#065F46",
                      padding: "2px 8px",
                      borderRadius: 9999,
                    }}
                  >
                    ตอบไวที่สุด
                  </span>
                </div>
                <div style={{ fontSize: "0.84rem", color: "#475569", marginTop: 2 }}>
                  ทักแชทสอบถามเรื่อง: <strong>&ldquo;{activeTopic.label}&rdquo;</strong>
                </div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => handleCopy(lineOaId, "line")}
                style={{
                  fontFamily: "inherit",
                  fontSize: "0.83rem",
                  fontWeight: 700,
                  padding: "9px 13px",
                  borderRadius: 10,
                  border: "1.5px solid #A7F3D0",
                  background: "#FFFFFF",
                  color: "#047857",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <BrandIcon name="copy" size={14} color="#047857" accent="#36CE66" />
                <span>{copiedKey === "line" ? "คัดลอก ID แล้ว" : "คัดลอก ID"}</span>
              </button>

              <TrackedLineOaLink
                placement="contact"
                href={lineOaUrl}
                lineOaId={lineOaId}
                style={{
                  fontSize: "0.86rem",
                  fontWeight: 800,
                  padding: "10px 16px",
                  borderRadius: 10,
                  background: "#06C755",
                  color: "#FFFFFF",
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  boxShadow: "0 4px 12px rgba(6, 199, 85, 0.24)",
                }}
              >
                <BrandIcon name="line_chat" size={16} color="#FFFFFF" accent="#FFFFFF" />
                <span>แชท LINE OA ↗</span>
              </TrackedLineOaLink>
            </div>
          </div>

          {/* Email Support Banner */}
          <div
            style={{
              background: "#F8FAFC",
              border: "1.5px solid #E2E8F0",
              borderRadius: 16,
              padding: "16px 18px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 14,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 220, flex: 1 }}>
              <span
                style={{
                  width: 44,
                  height: 44,
                  minWidth: 44,
                  borderRadius: 12,
                  background: "#0A192F",
                  color: "#FFFFFF",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: "0.96rem", fontWeight: 800, color: "#0A192F" }}>
                  {supportEmail}
                </div>
                <div style={{ fontSize: "0.82rem", color: "#64748B", marginTop: 2 }}>
                  ตั้งหัวข้ออัตโนมัติ: <span style={{ color: "#0F172A", fontWeight: 600 }}>{activeTopic.emailSubject}</span>
                </div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => handleCopy(supportEmail, "email")}
                style={{
                  fontFamily: "inherit",
                  fontSize: "0.83rem",
                  fontWeight: 700,
                  padding: "9px 13px",
                  borderRadius: 10,
                  border: "1.5px solid #CBD5E1",
                  background: "#FFFFFF",
                  color: "#0A192F",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <BrandIcon name="copy" size={14} color="#0A192F" accent="#36CE66" />
                <span>{copiedKey === "email" ? "คัดลอกแล้ว" : "คัดลอก"}</span>
              </button>

              <a
                href={mailtoHref}
                style={{
                  fontSize: "0.86rem",
                  fontWeight: 800,
                  padding: "10px 16px",
                  borderRadius: 10,
                  background: "#0284C7",
                  color: "#FFFFFF",
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  boxShadow: "0 4px 12px rgba(2, 132, 199, 0.24)",
                }}
              >
                <span>ส่งอีเมล ↗</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Response SLA & Useful Links */}
      <div
        style={{
          marginTop: 4,
          padding: "14px 16px",
          borderRadius: 12,
          background: "#F8FAFC",
          border: "1px solid #E2E8F0",
          fontSize: "0.84rem",
          color: "#475569",
          lineHeight: 1.65,
        }}
      >
        <div>
          <strong>เวลาตอบกลับโดยประมาณ:</strong> ทีมงานจะตรวจสอบและตอบกลับอีเมลภายใน 24–48 ชั่วโมงในวันทำการ (สำหรับ LINE Official Account มักตอบกลับได้รวดเร็วกว่า)
        </div>
        <div style={{ marginTop: 6 }}>
          ดูข้อมูลเพิ่มเติมเกี่ยวกับบริการของเราได้ที่{" "}
          <Link href="/about" style={{ color: "#0284C7", fontWeight: 700 }}>
            เกี่ยวกับ FareTarget
          </Link>{" "}
          และ{" "}
          <Link href="/affiliate-disclosure" style={{ color: "#0284C7", fontWeight: 700 }}>
            การเปิดเผยข้อมูล Affiliate
          </Link>
        </div>
      </div>
    </div>
  );
}
