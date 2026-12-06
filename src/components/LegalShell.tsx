import React from "react";
import Link from "next/link";
import { BrandIcon, TargetAirLogo } from "@/components/BrandIcons";
import { FooterFacebookLink, TrackedLineOaLink } from "@/components/TrackedLinks";

export function LegalShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ minHeight: "100vh", background: "#F4F6F8" }}>
      <header className="ta-hero ta-hero-compact">
        <div className="ta-container">
          <div className="ta-topnav">
            <Link href="/" className="ta-brand">
              <TargetAirLogo size={32} />
              <span>
                FARE<strong>TARGET</strong>
              </span>
            </Link>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <Link
                href="/blog"
                style={{
                  background: "rgba(255,255,255,0.14)",
                  border: "1px solid rgba(255,255,255,0.28)",
                  color: "#FFFFFF",
                  padding: "7px 14px",
                  borderRadius: 9999,
                  fontWeight: 700,
                  fontSize: "0.84rem",
                  textDecoration: "none",
                }}
              >
                บทความ
              </Link>
              <Link
                href="/"
                style={{
                  background: "rgba(255,255,255,0.18)",
                  border: "1px solid rgba(255,255,255,0.35)",
                  color: "#FFFFFF",
                  padding: "7px 14px",
                  borderRadius: 9999,
                  fontWeight: 700,
                  fontSize: "0.84rem",
                  textDecoration: "none",
                }}
              >
                ← กลับหน้าค้นหา
              </Link>
            </div>
          </div>
          <h1 className="ta-h1" style={{ textAlign: "left", fontSize: "1.65rem" }}>
            {title}
          </h1>
        </div>
      </header>
      <main className="ta-main-content" style={{ paddingBottom: 48 }}>
        <article
          style={{
            background: "#FFFFFF",
            border: "1px solid #E2E8F0",
            borderRadius: 16,
            padding: "24px 28px",
            lineHeight: 1.75,
            color: "#1E293B",
          }}
        >
          {children}
        </article>

        <footer
          style={{
            marginTop: 22,
            paddingTop: 16,
            borderTop: "1px solid #E2E8F0",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            fontSize: "0.8rem",
            color: "#64748B",
          }}
        >
          <div>
            © {new Date().getFullYear()} <strong>FareTarget</strong> (faretarget.com) • Multi-City Flight Radar
          </div>
          <nav style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
            <TrackedLineOaLink
              placement="footer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 5,
                color: "#059669",
                fontWeight: 700,
                textDecoration: "none",
                whiteSpace: "nowrap",
              }}
            >
              <BrandIcon name="line_chat" size={14} color="#06C755" accent="#06C755" />
              <span>LINE OA</span>
            </TrackedLineOaLink>
            <FooterFacebookLink />
            <Link href="/" style={{ textDecoration: "none", color: "#475569" }}>
              หน้าสแกนตั๋ว
            </Link>
            <Link href="/blog" style={{ textDecoration: "none", color: "#475569" }}>
              บทความ (Blog)
            </Link>
            <Link href="/about" style={{ textDecoration: "none", color: "#475569" }}>
              เกี่ยวกับเรา
            </Link>
            <Link href="/contact" style={{ textDecoration: "none", color: "#475569" }}>
              ติดต่อเรา
            </Link>
            <Link href="/privacy" style={{ textDecoration: "none", color: "#475569" }}>
              นโยบายความเป็นส่วนตัว
            </Link>
            <Link href="/terms" style={{ textDecoration: "none", color: "#475569" }}>
              เงื่อนไขการใช้งาน
            </Link>
            <Link href="/affiliate-disclosure" style={{ textDecoration: "none", color: "#475569" }}>
              การเปิดเผยข้อมูล Affiliate
            </Link>
          </nav>
        </footer>
      </main>
    </div>
  );
}
