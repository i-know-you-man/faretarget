"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ALL_GEAR_PROVINCES,
  GEAR_MERCHANT_META,
  GEAR_REGIONS,
  type GearCategory,
  type GearMerchant,
  type GearProduct,
  type GearRouteMode,
} from "@/lib/gear-catalog";

interface GearFormState {
  id?: string;
  slug: string;
  category: GearCategory;
  merchant: GearMerchant;
  route_mode: GearRouteMode;
  title_th: string;
  title_en: string;
  subtitle_th: string;
  subtitle_en: string;
  badge_th: string;
  badge_en: string;
  cta_th: string;
  cta_en: string;
  image_url: string;
  affiliate_url: string;
  fallback_url: string;
  price_hint_thb: string;
  country_code: string;
  region_slug: string;
  province_slugs_text: string;
  airport_codes_text: string;
  target_lang: "th" | "en" | "all";
  priority: number;
  is_active: boolean;
}

const EMPTY_GEAR_FORM: GearFormState = {
  slug: "",
  category: "klook",
  merchant: "klook",
  route_mode: "redirect",
  title_th: "",
  title_en: "",
  subtitle_th: "",
  subtitle_en: "",
  badge_th: "",
  badge_en: "",
  cta_th: "เช็กดีลล่าสุด ↗",
  cta_en: "View Deal ↗",
  image_url: "/images/gear/klook-thailand.jpg",
  affiliate_url: "",
  fallback_url: "",
  price_hint_thb: "",
  country_code: "TH",
  region_slug: "th-south",
  province_slugs_text: "phuket",
  airport_codes_text: "HKT",
  target_lang: "all",
  priority: 100,
  is_active: true,
};

function productToForm(p: GearProduct): GearFormState {
  return {
    id: p.id,
    slug: p.slug,
    category: p.category,
    merchant: p.merchant,
    route_mode: p.merchant === "amazon" ? "direct_beacon" : p.route_mode,
    title_th: p.title_th,
    title_en: p.title_en,
    subtitle_th: p.subtitle_th,
    subtitle_en: p.subtitle_en,
    badge_th: p.badge_th,
    badge_en: p.badge_en,
    cta_th: p.cta_th || "ดูรายละเอียด ↗",
    cta_en: p.cta_en || "View Deal ↗",
    image_url: p.image_url,
    affiliate_url: p.affiliate_url,
    fallback_url: p.fallback_url || "",
    price_hint_thb:
      p.merchant === "amazon" || p.price_hint_thb === null
        ? ""
        : String(p.price_hint_thb),
    country_code: p.country_code || "GLOBAL",
    region_slug: p.region_slug || "GLOBAL",
    province_slugs_text: (p.province_slugs || []).join(", "),
    airport_codes_text: (p.airport_codes || []).join(", "),
    target_lang: p.target_lang || "all",
    priority: p.priority ?? 100,
    is_active: p.is_active !== false,
  };
}

export function AdminGearPanel() {
  const [products, setProducts] = useState<GearProduct[]>([]);
  const [storageMode, setStorageMode] = useState<"supabase" | "default_catalog">("default_catalog");
  const [tableReady, setTableReady] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [seeding, setSeeding] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [generatingImg, setGeneratingImg] = useState<boolean>(false);
  const [imgFeedback, setImgFeedback] = useState<{
    type: "loading" | "ok" | "err";
    text: string;
  } | null>(null);
  const [aiPrompt, setAiPrompt] = useState<string>("");
  const [aiVariation, setAiVariation] = useState<number>(0);
  const [imageHistory, setImageHistory] = useState<string[]>([
    EMPTY_GEAR_FORM.image_url,
  ]);
  const [lastPromptUsed, setLastPromptUsed] = useState<string>("");
  const [filterMerchant, setFilterMerchant] = useState<string>("all");
  const [form, setForm] = useState<GearFormState>(EMPTY_GEAR_FORM);
  const [statusMsg, setStatusMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch("/api/admin/gear");
      const json = (await resp.json()) as {
        products?: GearProduct[];
        storageMode?: "supabase" | "default_catalog";
        tableReady?: boolean;
        error?: string;
      };
      if (!resp.ok) {
        setStatusMsg({ type: "err", text: json.error || "โหลดรายการสินค้าไม่สำเร็จ" });
        return;
      }
      setProducts(json.products || []);
      setStorageMode(json.storageMode || "default_catalog");
      setTableReady(Boolean(json.tableReady));
    } catch (err) {
      setStatusMsg({
        type: "err",
        text: err instanceof Error ? err.message : "โหลดข้อมูลไม่สำเร็จ",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  const handleSeedDefaults = async () => {
    setSeeding(true);
    setStatusMsg(null);
    try {
      const resp = await fetch("/api/admin/gear", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "seed" }),
      });
      const json = (await resp.json()) as { inserted?: number; error?: string };
      if (!resp.ok) {
        setStatusMsg({ type: "err", text: json.error || "นำเข้าข้อมูลเริ่มต้นไม่สำเร็จ" });
        return;
      }
      setStatusMsg({
        type: "ok",
        text: `✅ นำเข้าสินค้าเริ่มต้น ${json.inserted || 11} รายการลง Supabase สำเร็จ`,
      });
      await loadProducts();
    } finally {
      setSeeding(false);
    }
  };

  const handleUploadImage = async (file: File) => {
    setUploading(true);
    setStatusMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("slug", `gear-${form.slug || "item"}`);
      fd.append("alt", form.title_th || "Travel gear");
      const resp = await fetch("/api/admin/media", { method: "POST", body: fd });
      const json = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !json.url) {
        setStatusMsg({ type: "err", text: json.error || "อัปโหลดรูปภาพไม่สำเร็จ" });
        return;
      }
      setForm((prev) => ({ ...prev, image_url: json.url || prev.image_url }));
      if (json.url) {
        const nextUrl = json.url;
        setImageHistory((prev) => [nextUrl, ...prev.filter((u) => u !== nextUrl)].slice(0, 4));
      }
      setStatusMsg({ type: "ok", text: `🖼️ อัปโหลดรูปสำเร็จ: ${json.url}` });
    } finally {
      setUploading(false);
    }
  };

  const handleGenerateAiImage = async (isRegenerate: boolean) => {
    setGeneratingImg(true);
    setStatusMsg(null);
    setImgFeedback({
      type: "loading",
      text: isRegenerate
        ? "⏳ กำลังเจนรูปใหม่ (Regenerate) ด้วย Gemini Nano Banana... (รอประมาณ 10–20 วินาที)"
        : "⏳ กำลังเจนรูปด้วย Gemini Nano Banana... (รอประมาณ 10–20 วินาที)",
    });
    const nextVariation = isRegenerate ? aiVariation + 1 : aiVariation;
    try {
      const resp = await fetch("/api/admin/gear/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: form.slug.trim(),
          title_th: form.title_th.trim(),
          title_en: form.title_en.trim(),
          subtitle_th: form.subtitle_th.trim(),
          subtitle_en: form.subtitle_en.trim(),
          category: form.category,
          merchant: form.merchant,
          country_code: form.country_code.trim(),
          region_slug: form.region_slug.trim(),
          province_slugs: form.province_slugs_text
            .split(",")
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean),
          custom_prompt: aiPrompt.trim(),
          variation: nextVariation,
        }),
      });
      const json = (await resp.json()) as {
        url?: string;
        model?: string;
        promptUsed?: string;
        error?: string;
      };
      if (!resp.ok || !json.url) {
        const errText = json.error || "เจนรูปภาพด้วย AI ไม่สำเร็จ";
        const friendlyErr = errText.includes("429")
          ? `${errText} — (คีย์ Gemini ปัจจุบันอยู่บน Free Tier ซึ่งยังไม่เปิดโควตา API เจนรูป ต้องกด Set up Billing ใน Google AI Studio ก่อนครับ)`
          : errText;
        setImgFeedback({ type: "err", text: `⚠️ ${friendlyErr}` });
        setStatusMsg({ type: "err", text: friendlyErr });
        return;
      }

      const newUrl = json.url;
      setForm((prev) => ({ ...prev, image_url: newUrl }));
      setImageHistory((prev) => [newUrl, ...prev.filter((u) => u !== newUrl)].slice(0, 4));
      setAiVariation(nextVariation + 1);
      setLastPromptUsed(json.promptUsed || "");
      const okText = `✨ เจนรูปใหม่ด้วย ${json.model || "Cloudflare Workers AI"} สำเร็จ — กด "💾 บันทึกรายการ Affiliate" เพื่อใช้รูปนี้บนหน้าเว็บจริง`;
      setImgFeedback({ type: "ok", text: okText });
      setStatusMsg({ type: "ok", text: okText });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "เกิดข้อผิดพลาดระหว่างเจนรูป AI";
      setImgFeedback({ type: "err", text: `⚠️ ${errMsg}` });
      setStatusMsg({ type: "err", text: errMsg });
    } finally {
      setGeneratingImg(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    const isAmazon = form.merchant === "amazon";
    const payload = {
      id: form.id,
      slug: form.slug.trim(),
      category: form.category,
      merchant: form.merchant,
      route_mode: isAmazon ? "direct_beacon" : form.route_mode,
      title_th: form.title_th.trim(),
      title_en: form.title_en.trim() || form.title_th.trim(),
      subtitle_th: form.subtitle_th.trim(),
      subtitle_en: form.subtitle_en.trim(),
      badge_th: form.badge_th.trim(),
      badge_en: form.badge_en.trim(),
      cta_th: form.cta_th.trim(),
      cta_en: form.cta_en.trim(),
      image_url: form.image_url.trim(),
      affiliate_url: form.affiliate_url.trim(),
      fallback_url: form.fallback_url.trim(),
      price_hint_thb:
        isAmazon || !form.price_hint_thb.trim() ? null : Number(form.price_hint_thb),
      country_code: form.country_code.trim().toUpperCase() || "GLOBAL",
      region_slug: form.region_slug.trim() || "GLOBAL",
      province_slugs: form.province_slugs_text
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
      airport_codes: form.airport_codes_text
        .split(",")
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean),
      target_lang: form.target_lang,
      placements: ["home", "route_guide", "blog"],
      priority: Number(form.priority) || 100,
      is_active: form.is_active,
    };

    try {
      const url = form.id ? `/api/admin/gear/${encodeURIComponent(form.id)}` : "/api/admin/gear";
      const method = form.id ? "PATCH" : "POST";
      const resp = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await resp.json()) as { product?: GearProduct; error?: string };
      if (!resp.ok || !json.product) {
        setStatusMsg({ type: "err", text: json.error || "บันทึกข้อมูลไม่สำเร็จ" });
        return;
      }
      setStatusMsg({ type: "ok", text: `✅ บันทึก "${json.product.title_th}" เรียบร้อยแล้ว` });
      setForm(productToForm(json.product));
      await loadProducts();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (p: GearProduct) => {
    if (!p.id) return;
    const resp = await fetch(`/api/admin/gear/${encodeURIComponent(p.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !p.is_active }),
    });
    if (resp.ok) {
      await loadProducts();
    }
  };

  const handleDelete = async (p: GearProduct) => {
    if (!p.id) return;
    const resp = await fetch(`/api/admin/gear/${encodeURIComponent(p.id)}`, {
      method: "DELETE",
    });
    if (resp.ok) {
      setStatusMsg({ type: "ok", text: `🗑️ ลบ "${p.title_th}" แล้ว` });
      if (form.id === p.id) setForm(EMPTY_GEAR_FORM);
      await loadProducts();
    }
  };

  const visibleList =
    filterMerchant === "all"
      ? products
      : products.filter((p) => p.merchant === filterMerchant);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Top Status & Seed Banner */}
      <div
        style={{
          background: "#FFFFFF",
          border: "1px solid #E2E8F0",
          borderRadius: 16,
          padding: "16px 20px",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
        }}
      >
        <div>
          <h2 style={{ margin: "0 0 4px", fontSize: "1.1rem", fontWeight: 800, color: "#0A192F" }}>
            🎒 Travel Gear &amp; Packages Affiliate Manager
          </h2>
          <p style={{ margin: 0, fontSize: "0.82rem", color: "#64748B" }}>
            สถานะฐานข้อมูล:{" "}
            <strong style={{ color: tableReady ? "#059669" : "#D97706" }}>
              {tableReady
                ? `Supabase Production (${storageMode})`
                : "Default Catalog Fallback (รัน 010_affiliate_products.sql ใน Supabase เพื่อเปิดโหมดบันทึกถาวร)"}
            </strong>
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            disabled={seeding || !tableReady}
            onClick={handleSeedDefaults}
            style={{
              background: tableReady ? "#0A192F" : "#CBD5E1",
              color: tableReady ? "#36CE66" : "#475569",
              border: "none",
              borderRadius: 10,
              padding: "8px 14px",
              fontSize: "0.8rem",
              fontWeight: 800,
              cursor: tableReady ? "pointer" : "not-allowed",
            }}
          >
            {seeding ? "กำลังนำเข้า..." : "⚡ นำเข้าสินค้าเริ่มต้น (11 รายการ) ลง Supabase"}
          </button>
          <button
            type="button"
            onClick={() => {
              setForm(EMPTY_GEAR_FORM);
              setAiPrompt("");
              setAiVariation(0);
              setLastPromptUsed("");
              setImageHistory([EMPTY_GEAR_FORM.image_url]);
              setStatusMsg(null);
            }}
            style={{
              background: "#36CE66",
              color: "#062814",
              border: "none",
              borderRadius: 10,
              padding: "8px 14px",
              fontSize: "0.8rem",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            + เพิ่มสินค้า / แพ็กเกจใหม่
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: 12,
            fontWeight: 700,
            fontSize: "0.84rem",
            background: statusMsg.type === "ok" ? "#ECFDF5" : "#FEF2F2",
            border: statusMsg.type === "ok" ? "1px solid #A7F3D0" : "1px solid #FECACA",
            color: statusMsg.type === "ok" ? "#065F46" : "#B91C1C",
          }}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Split Panel: Left List + Right Form */}
      <div className="ta-admin-studio-grid">
        {/* Left: Product List */}
        <aside
          style={{
            background: "#FFFFFF",
            border: "1px solid #E2E8F0",
            borderRadius: 16,
            padding: 16,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <strong style={{ fontSize: "0.9rem", color: "#0A192F" }}>
              รายการทั้งหมด ({visibleList.length})
            </strong>
            <select
              value={filterMerchant}
              onChange={(e) => setFilterMerchant(e.target.value)}
              style={{
                border: "1px solid #CBD5E1",
                borderRadius: 8,
                padding: "4px 8px",
                fontSize: "0.76rem",
                fontWeight: 700,
              }}
            >
              <option value="all">ทุกพาร์ทเนอร์</option>
              <option value="klook">Klook</option>
              <option value="airalo">Airalo</option>
              <option value="ekta">EKTA</option>
              <option value="12go">12Go</option>
              <option value="shopee">Shopee</option>
              <option value="lazada">Lazada</option>
              <option value="amazon">Amazon</option>
            </select>
          </div>

          {loading ? (
            <div style={{ fontSize: "0.82rem", color: "#64748B", padding: 12 }}>กำลังโหลด...</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 680, overflowY: "auto" }}>
              {visibleList.map((p) => {
                const mMeta = GEAR_MERCHANT_META[p.merchant] || GEAR_MERCHANT_META.other;
                const isSelected = form.slug === p.slug;
                return (
                  <div
                    key={p.id || p.slug}
                    style={{
                      border: isSelected ? "2px solid #0284C7" : "1px solid #E2E8F0",
                      borderRadius: 12,
                      padding: 10,
                      background: p.is_active ? "#FFFFFF" : "#F8FAFC",
                      opacity: p.is_active ? 1 : 0.65,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                      <img
                        src={p.image_url || "/images/gear/klook-thailand.jpg"}
                        alt={p.title_th}
                        style={{
                          width: 64,
                          height: 42,
                          objectFit: "cover",
                          borderRadius: 8,
                          border: "1px solid #E2E8F0",
                          flexShrink: 0,
                        }}
                      />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", marginBottom: 3 }}>
                          <span
                            style={{
                              background: mMeta.color,
                              color: "#FFFFFF",
                              padding: "1px 7px",
                              borderRadius: 9999,
                              fontSize: "0.68rem",
                              fontWeight: 800,
                            }}
                          >
                            {mMeta.label}
                          </span>
                          <span style={{ fontSize: "0.7rem", color: "#64748B", fontWeight: 700 }}>
                            {p.region_slug} • {p.click_count || 0} clicks
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: "0.8rem",
                            fontWeight: 800,
                            color: "#0A192F",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {p.title_th}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        onClick={() => {
                          setForm(productToForm(p));
                          setAiPrompt("");
                          setAiVariation(0);
                          setLastPromptUsed("");
                          setImageHistory(p.image_url ? [p.image_url] : []);
                        }}
                        style={{
                          flex: 1,
                          border: "1px solid #CBD5E1",
                          background: "#F8FAFC",
                          borderRadius: 8,
                          padding: "4px 8px",
                          fontSize: "0.74rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        แก้ไข
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleActive(p)}
                        style={{
                          border: "1px solid #CBD5E1",
                          background: p.is_active ? "#ECFDF5" : "#FEF2F2",
                          color: p.is_active ? "#047857" : "#B91C1C",
                          borderRadius: 8,
                          padding: "4px 8px",
                          fontSize: "0.74rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        {p.is_active ? "เปิดอยู่" : "ปิดอยู่"}
                      </button>
                      <a
                        href={
                          p.merchant === "amazon"
                            ? p.affiliate_url
                            : `/go/gear/${encodeURIComponent(p.slug)}?src=admin_test`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          border: "1px solid #CBD5E1",
                          background: "#FFFFFF",
                          color: "#0284C7",
                          borderRadius: 8,
                          padding: "4px 8px",
                          fontSize: "0.74rem",
                          fontWeight: 700,
                          textDecoration: "none",
                        }}
                      >
                        ทดสอบ ↗
                      </a>
                      {p.id && !p.id.startsWith("local-") && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(p)}
                          style={{
                            border: "1px solid #FECACA",
                            background: "#FEF2F2",
                            color: "#B91C1C",
                            borderRadius: 8,
                            padding: "4px 8px",
                            fontSize: "0.74rem",
                            fontWeight: 700,
                            cursor: "pointer",
                          }}
                        >
                          ลบ
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right: Create / Edit Form */}
        <form
          onSubmit={handleSave}
          style={{
            background: "#FFFFFF",
            border: "1px solid #E2E8F0",
            borderRadius: 16,
            padding: 20,
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: 800, color: "#0A192F" }}>
              {form.id ? `แก้ไขรายการ: ${form.slug}` : "สร้างรายการ Affiliate ใหม่"}
            </h3>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.82rem", fontWeight: 700 }}>
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm((prev) => ({ ...prev, is_active: e.target.checked }))}
              />
              เปิดแสดงผลบนเว็บ
            </label>
          </div>

          {form.merchant === "amazon" && (
            <div
              style={{
                background: "#FFFBEB",
                border: "1px solid #FDE68A",
                color: "#92400E",
                borderRadius: 10,
                padding: "9px 12px",
                fontSize: "0.78rem",
                fontWeight: 600,
              }}
            >
              ⚠️ <strong>Amazon Associates Compliance:</strong> ระบบจะล็อกโหมดลิงก์ตรง (<code>direct_beacon</code> ไม่ผ่าน <code>/go/</code>) และซ่อนราคาตายตัวอัตโนมัติตามกฎ Amazon
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
              <span>พาร์ทเนอร์ (Merchant)</span>
              <select
                value={form.merchant}
                onChange={(e) => {
                  const m = e.target.value as GearMerchant;
                  setForm((prev) => ({
                    ...prev,
                    merchant: m,
                    route_mode: m === "amazon" ? "direct_beacon" : "redirect",
                    price_hint_thb: m === "amazon" ? "" : prev.price_hint_thb,
                  }));
                }}
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              >
                <option value="klook">Klook (Travelpayouts)</option>
                <option value="airalo">Airalo eSIM (Travelpayouts)</option>
                <option value="ekta">EKTA Insurance (Travelpayouts)</option>
                <option value="12go">12Go Transfers (Travelpayouts)</option>
                <option value="shopee">Shopee</option>
                <option value="lazada">Lazada</option>
                <option value="amazon">Amazon Associates</option>
                <option value="travelpayouts">Travelpayouts (อื่นๆ)</option>
                <option value="other">Other</option>
              </select>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
              <span>หมวดหมู่ (Category)</span>
              <select
                value={form.category}
                onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value as GearCategory }))}
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              >
                <option value="klook">ทัวร์ &amp; กิจกรรม (klook)</option>
                <option value="transfer">รถรับส่ง &amp; เรือ (transfer)</option>
                <option value="esim">ซิม / eSIM (esim)</option>
                <option value="insurance">ประกันเดินทาง (insurance)</option>
                <option value="gear">อุปกรณ์เดินทาง (gear)</option>
                <option value="other">อื่นๆ (other)</option>
              </select>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
              <span>Slug (ใช้ใน /go/gear/[slug])</span>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => setForm((prev) => ({ ...prev, slug: e.target.value }))}
                placeholder="เช่น klook-krabi-4-islands"
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              />
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
              <span>ชื่อสินค้า/แพ็กเกจ (TH) *</span>
              <input
                type="text"
                required
                value={form.title_th}
                onChange={(e) => setForm((prev) => ({ ...prev, title_th: e.target.value }))}
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
              <span>ชื่อสินค้า/แพ็กเกจ (EN)</span>
              <input
                type="text"
                value={form.title_en}
                onChange={(e) => setForm((prev) => ({ ...prev, title_en: e.target.value }))}
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              />
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
              <span>คำอธิบายสั้น (TH)</span>
              <input
                type="text"
                value={form.subtitle_th}
                onChange={(e) => setForm((prev) => ({ ...prev, subtitle_th: e.target.value }))}
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
              <span>คำอธิบายสั้น (EN)</span>
              <input
                type="text"
                value={form.subtitle_en}
                onChange={(e) => setForm((prev) => ({ ...prev, subtitle_en: e.target.value }))}
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              />
            </label>
          </div>

          <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
            <span>Affiliate URL * (วางลิงก์จาก Travelpayouts Link Generator เช่น https://tp.media/r?... หรือ https://*.tpo.lu/... หรือวางลิงก์ Shopee / Lazada / Amazon ได้เลย)</span>
            <input
              type="url"
              required
              value={form.affiliate_url}
              onChange={(e) => setForm((prev) => ({ ...prev, affiliate_url: e.target.value }))}
              placeholder="https://www.klook.com/th/..."
              style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
            />
          </label>

          {/* AI Image Studio + Upload + 4-History Strip */}
          <div
            style={{
              background: "#F8FAFC",
              border: "1px solid #CBD5E1",
              borderRadius: 12,
              padding: 14,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "flex-start" }}>
              {form.image_url && (
                <img
                  src={form.image_url}
                  alt="Preview"
                  style={{
                    width: 210,
                    height: 132,
                    objectFit: "cover",
                    borderRadius: 10,
                    border: "1px solid #CBD5E1",
                    flexShrink: 0,
                    background: "#E2E8F0",
                  }}
                />
              )}

              <div style={{ flex: "1 1 260px", display: "flex", flexDirection: "column", gap: 10 }}>
                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
                  <span>URL รูปภาพสินค้า (หรือเจนด้วย AI ด้านล่าง)</span>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <input
                      type="text"
                      value={form.image_url}
                      onChange={(e) => setForm((prev) => ({ ...prev, image_url: e.target.value }))}
                      style={{
                        flex: "1 1 200px",
                        border: "1px solid #CBD5E1",
                        background: "#FFFFFF",
                        borderRadius: 8,
                        padding: "8px 10px",
                      }}
                    />
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/avif"
                      style={{ display: "none" }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadImage(f);
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => fileRef.current?.click()}
                      style={{
                        border: "1px solid #0284C7",
                        background: "#EFF6FF",
                        color: "#0284C7",
                        borderRadius: 8,
                        padding: "8px 12px",
                        fontSize: "0.78rem",
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      {uploading ? "กำลังอัปโหลด..." : "📤 อัปโหลดเอง"}
                    </button>
                  </div>
                </label>

                <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
                  <span>✨ เขียน Prompt สั้นๆ ให้ AI เจนรูป (ไม่บังคับ — ปล่อยว่าง = ระบบคิดให้จากชื่อและจังหวัด)</span>
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="เช่น เรือดินเนอร์แม่น้ำเจ้าพระยาตอนกลางคืน เห็นวัดอรุณฯ แสงอบอุ่น"
                    style={{
                      border: "1px solid #CBD5E1",
                      background: "#FFFFFF",
                      borderRadius: 8,
                      padding: "8px 10px",
                    }}
                  />
                </label>

                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <button
                    type="button"
                    disabled={generatingImg}
                    onClick={() => void handleGenerateAiImage(false)}
                    style={{
                      background: generatingImg
                        ? "#94A3B8"
                        : "linear-gradient(135deg, #0A192F 0%, #0284C7 100%)",
                      color: "#FFFFFF",
                      border: "none",
                      borderRadius: 8,
                      padding: "8px 14px",
                      fontSize: "0.78rem",
                      fontWeight: 800,
                      cursor: generatingImg ? "wait" : "pointer",
                    }}
                  >
                    {generatingImg ? "⏳ กำลังเจนรูปด้วย AI..." : "✨ เจนรูปด้วย AI (Flux.1)"}
                  </button>
                  <button
                    type="button"
                    disabled={generatingImg}
                    onClick={() => void handleGenerateAiImage(true)}
                    style={{
                      background: "#FFFFFF",
                      color: "#0A192F",
                      border: "1px solid #94A3B8",
                      borderRadius: 8,
                      padding: "8px 12px",
                      fontSize: "0.78rem",
                      fontWeight: 800,
                      cursor: generatingImg ? "wait" : "pointer",
                    }}
                  >
                    {generatingImg ? "⏳ กำลังเจนใหม่..." : "🔄 เจนใหม่ (Regenerate)"}
                  </button>
                </div>
              </div>
            </div>

            {imgFeedback && (
              <div
                style={{
                  padding: "8px 12px",
                  borderRadius: 8,
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  lineHeight: 1.45,
                  background:
                    imgFeedback.type === "loading"
                      ? "#EFF6FF"
                      : imgFeedback.type === "ok"
                        ? "#ECFDF5"
                        : "#FEF2F2",
                  border:
                    imgFeedback.type === "loading"
                      ? "1px solid #93C5FD"
                      : imgFeedback.type === "ok"
                        ? "1px solid #86EFAC"
                        : "1px solid #FECACA",
                  color:
                    imgFeedback.type === "loading"
                      ? "#1D4ED8"
                      : imgFeedback.type === "ok"
                        ? "#065F46"
                        : "#B91C1C",
                }}
              >
                {imgFeedback.text}
              </div>
            )}

            {lastPromptUsed && (
              <div style={{ fontSize: "0.72rem", color: "#475569", lineHeight: 1.45 }}>
                <strong>Prompt ที่ใช้ล่าสุด:</strong> {lastPromptUsed}
              </div>
            )}

            {imageHistory.length > 1 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingTop: 6, borderTop: "1px dashed #CBD5E1" }}>
                <span style={{ fontSize: "0.74rem", fontWeight: 800, color: "#0A192F" }}>
                  ประวัติรูปที่เจน (คลิกเพื่อสลับเทียบได้สูงสุด 4 ภาพ):
                </span>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {imageHistory.map((imgUrl, idx) => {
                    const active = form.image_url === imgUrl;
                    return (
                      <button
                        key={`${imgUrl}-${idx}`}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, image_url: imgUrl }))}
                        style={{
                          padding: 2,
                          borderRadius: 8,
                          border: active ? "2px solid #0284C7" : "1px solid #CBD5E1",
                          background: "#FFFFFF",
                          cursor: "pointer",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: 2,
                        }}
                      >
                        <img
                          src={imgUrl}
                          alt={`Option ${idx + 1}`}
                          style={{ width: 88, height: 55, objectFit: "cover", borderRadius: 6 }}
                        />
                        <span style={{ fontSize: "0.66rem", fontWeight: 700, color: active ? "#0284C7" : "#64748B" }}>
                          {active ? "✓ เลือกใช้อยู่" : `แบบที่ ${idx + 1}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Targeting: Region / Province / Airport / Price */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
              <span>ประเทศ (Country Code)</span>
              <input
                type="text"
                value={form.country_code}
                onChange={(e) => setForm((prev) => ({ ...prev, country_code: e.target.value }))}
                placeholder="TH / JP / KR / GLOBAL"
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
              <span>ภูมิภาค (Region Slug)</span>
              <select
                value={form.region_slug}
                onChange={(e) => setForm((prev) => ({ ...prev, region_slug: e.target.value }))}
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              >
                <option value="GLOBAL">GLOBAL (ทุกพื้นที่)</option>
                {GEAR_REGIONS.map((r) => (
                  <option key={r.slug} value={r.slug}>
                    {r.nameTh} ({r.slug})
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
              <span>ราคาเริ่มต้นโดยประมาณ (THB)</span>
              <input
                type="number"
                disabled={form.merchant === "amazon"}
                value={form.price_hint_thb}
                onChange={(e) => setForm((prev) => ({ ...prev, price_hint_thb: e.target.value }))}
                placeholder={form.merchant === "amazon" ? "ปิดสำหรับ Amazon" : "เช่น 1450"}
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
              <span>ลำดับ (Priority น้อยขึ้นก่อน)</span>
              <input
                type="number"
                value={form.priority}
                onChange={(e) => setForm((prev) => ({ ...prev, priority: Number(e.target.value) || 100 }))}
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              />
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
              <span>จังหวัด/เมืองเป้าหมาย (คั่นด้วยลูกน้ำ)</span>
              <input
                type="text"
                value={form.province_slugs_text}
                onChange={(e) => setForm((prev) => ({ ...prev, province_slugs_text: e.target.value }))}
                placeholder="เช่น phuket, krabi หรือ GLOBAL"
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              />
              <span style={{ fontSize: "0.7rem", color: "#64748B", fontWeight: 500 }}>
                ตัวอย่าง slug: {ALL_GEAR_PROVINCES.slice(0, 6).map((p) => p.slug).join(", ")}
              </span>
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
              <span>รหัสสนามบิน IATA (คั่นด้วยลูกน้ำ)</span>
              <input
                type="text"
                value={form.airport_codes_text}
                onChange={(e) => setForm((prev) => ({ ...prev, airport_codes_text: e.target.value }))}
                placeholder="เช่น HKT, KBV, USM"
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              />
            </label>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
              <span>Badge (TH)</span>
              <input
                type="text"
                value={form.badge_th}
                onChange={(e) => setForm((prev) => ({ ...prev, badge_th: e.target.value }))}
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
              <span>ปุ่ม CTA (TH)</span>
              <input
                type="text"
                value={form.cta_th}
                onChange={(e) => setForm((prev) => ({ ...prev, cta_th: e.target.value }))}
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: "0.78rem", fontWeight: 700 }}>
              <span>ภาษาเป้าหมาย</span>
              <select
                value={form.target_lang}
                onChange={(e) => setForm((prev) => ({ ...prev, target_lang: e.target.value as "th" | "en" | "all" }))}
                style={{ border: "1px solid #CBD5E1", borderRadius: 8, padding: "8px 10px" }}
              >
                <option value="all">ทั้งไทยและอังกฤษ (all)</option>
                <option value="th">เฉพาะภาษาไทย (th)</option>
                <option value="en">เฉพาะภาษาอังกฤษ (en)</option>
              </select>
            </label>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, paddingTop: 6 }}>
            <button
              type="submit"
              disabled={saving}
              style={{
                background: "#0A192F",
                color: "#36CE66",
                border: "none",
                borderRadius: 10,
                padding: "10px 20px",
                fontSize: "0.86rem",
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              {saving ? "กำลังบันทึก..." : "💾 บันทึกรายการ Affiliate"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
