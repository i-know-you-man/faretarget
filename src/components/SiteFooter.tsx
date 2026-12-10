import React from "react";
import Link from "next/link";
import { BrandIcon } from "@/components/BrandIcons";
import { FooterFacebookLink, TrackedLineOaLink } from "@/components/TrackedLinks";
import type { LangCode } from "@/lib/types";

export function SiteFooter({ lang }: { lang: LangCode }) {
  const isTh = lang === "th";
  const isDe = lang === "de";

  return (
    <footer
      style={{
        marginTop: 26,
        paddingTop: 18,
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
        © {new Date().getFullYear()} <strong>FareTarget</strong> (faretarget.com) •{" "}
        {isDe ? "Multi-Airport Flugpreis-Radar" : "Multi-City Flight Radar"}
      </div>
      <nav style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
        {!isDe && (
          <>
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
          </>
        )}
        <Link href={isDe ? "/de/blog" : isTh ? "/blog" : "/en/blog"} style={{ textDecoration: "none" }}>
          {isTh ? "บทความ (Blog)" : "Blog"}
        </Link>
        {isDe ? (
          <>
            <Link href="/de/impressum" style={{ textDecoration: "none" }}>
              Impressum
            </Link>
            <Link href="/de/datenschutz" style={{ textDecoration: "none" }}>
              Datenschutz
            </Link>
            <Link href="/affiliate-disclosure" style={{ textDecoration: "none" }}>
              Affiliate-Hinweis
            </Link>
          </>
        ) : (
          <>
            <Link href="/about" style={{ textDecoration: "none" }}>
              {isTh ? "เกี่ยวกับเรา" : "About"}
            </Link>
            <Link href="/contact" style={{ textDecoration: "none" }}>
              {isTh ? "ติดต่อเรา" : "Contact Us"}
            </Link>
            <Link href="/privacy" style={{ textDecoration: "none" }}>
              {isTh ? "นโยบายความเป็นส่วนตัว" : "Privacy Policy"}
            </Link>
            <Link href="/terms" style={{ textDecoration: "none" }}>
              {isTh ? "เงื่อนไขการใช้งาน" : "Terms"}
            </Link>
            <Link href="/affiliate-disclosure" style={{ textDecoration: "none" }}>
              {isTh ? "การเปิดเผยข้อมูล Affiliate" : "Affiliate Disclosure"}
            </Link>
          </>
        )}
      </nav>
    </footer>
  );
}
