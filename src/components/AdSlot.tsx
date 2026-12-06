"use client";

import React, { useEffect } from "react";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

export function AdSlot({
  slotId,
  label = "Advertisement",
  minHeight = 100,
}: {
  slotId?: string;
  label?: string;
  minHeight?: number;
}) {
  const clientId = (process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || "").trim();
  const effectiveSlot = (slotId || process.env.NEXT_PUBLIC_ADSENSE_SLOT_MID || "").trim();

  useEffect(() => {
    if (!clientId || !effectiveSlot) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // AdSense script not loaded or ad blocker active
    }
  }, [clientId, effectiveSlot]);

  if (clientId && effectiveSlot) {
    return (
      <div
        style={{
          margin: "18px 0",
          minHeight,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ins
          className="adsbygoogle"
          style={{ display: "block", width: "100%" }}
          data-ad-client={clientId}
          data-ad-slot={effectiveSlot}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      </div>
    );
  }

  if (process.env.NODE_ENV !== "development") {
    return null;
  }

  // Clean, subtle development preview so user sees exact safe ad placement (away from CTAs!)
  return (
    <aside
      aria-label={label}
      style={{
        margin: "18px 0",
        minHeight,
        background: "#FFFFFF",
        border: "1px dashed #CBD5E1",
        borderRadius: 12,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        padding: "12px 16px",
        color: "#64748B",
        fontSize: "0.78rem",
      }}
    >
      <span
        style={{
          fontSize: "0.68rem",
          fontWeight: 700,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: "#94A3B8",
        }}
      >
        Google AdSense Safe Zone (In-Feed)
      </span>
      <span>
        ตำแหน่งโฆษณาปลอดภัย — ห่างจากปุ่มค้นหาและปุ่มจองตั๋ว (ใส่{" "}
        <code>NEXT_PUBLIC_ADSENSE_CLIENT_ID</code> เมื่ออนุมัติ)
      </span>
    </aside>
  );
}
