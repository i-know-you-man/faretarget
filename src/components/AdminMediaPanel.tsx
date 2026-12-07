"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MediaLibraryItem } from "@/lib/media-storage";
import { AdminIcon } from "@/components/AdminEditorialIcons";

interface AdminMediaPanelProps {
  hasActivePost: boolean;
  onUseAsCover: (url: string) => void;
  onInsertIntoMarkdown: (url: string, alt: string) => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function AdminMediaPanel({
  hasActivePost,
  onUseAsCover,
  onInsertIntoMarkdown,
}: AdminMediaPanelProps) {
  const [items, setItems] = useState<MediaLibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadMedia = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await fetch("/api/admin/media", { cache: "no-store" });
      if (!resp.ok) return;
      const json = (await resp.json()) as { items?: MediaLibraryItem[] };
      if (Array.isArray(json.items)) setItems(json.items);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMedia();
  }, [loadMedia]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) => it.name.toLowerCase().includes(q));
  }, [items, search]);

  const handleUpload = async (file: File) => {
    setUploading(true);
    setToast(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("slug", file.name.replace(/\.[^.]+$/, ""));
      fd.append("alt", "ภาพประกอบบทความ FareTarget");
      const resp = await fetch("/api/admin/media", { method: "POST", body: fd });
      const json = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !json.url) {
        setToast({ type: "err", text: json.error || "อัปโหลดไม่สำเร็จ" });
        return;
      }
      setToast({ type: "ok", text: "อัปโหลดรูปใหม่เข้าคลังเรียบร้อยแล้ว" });
      await loadMedia();
    } catch (err) {
      setToast({ type: "err", text: err instanceof Error ? err.message : "อัปโหลดไม่สำเร็จ" });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (name: string) => {
    if (!window.confirm(`ต้องการลบรูป "${name}" ออกจากคลังถาวรใช่หรือไม่?`)) return;
    try {
      const resp = await fetch(`/api/admin/media?name=${encodeURIComponent(name)}`, {
        method: "DELETE",
      });
      if (resp.ok) {
        setItems((prev) => prev.filter((x) => x.name !== name));
        setToast({ type: "ok", text: `ลบรูป "${name}" แล้ว` });
      }
    } catch {
      setToast({ type: "err", text: "ลบรูปไม่สำเร็จ" });
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div
        className="ta-notion-doc"
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div>
          <h2 className="ta-ed-inline" style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, color: "#0A192F" }}>
            <AdminIcon name="image" size={18} />
            <span>คลังรูปภาพทั้งหมด ({items.length})</span>
          </h2>
          <p style={{ margin: "4px 0 0", fontSize: "0.8rem", color: "#64748B" }}>
            รวมรูปทั้งหมดที่เคยอัปโหลดและเจนจาก AI ใน Supabase Storage (<code>blog-media/blog/</code>)
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <div className="ta-ed-search-wrap" style={{ minWidth: 200 }}>
            <span className="ta-ed-search-icon">
              <AdminIcon name="search" size={14} />
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อไฟล์..."
              className="ta-ed-search-input"
              style={{ background: "#FFFFFF", borderColor: "#CBD5E1" }}
            />
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/avif"
            style={{ display: "none" }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUpload(f);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="ta-ed-btn ta-ed-btn-primary"
          >
            <AdminIcon name="upload" size={15} />
            <span>{uploading ? "กำลังอัปโหลด..." : "อัปโหลดรูปใหม่"}</span>
          </button>
          <button
            type="button"
            onClick={() => void loadMedia()}
            className="ta-ed-btn ta-ed-btn-outline"
          >
            <AdminIcon name="refresh" size={14} />
            <span>รีเฟรช</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          className="ta-ed-inline"
          style={{
            padding: "10px 14px",
            borderRadius: 10,
            fontSize: "0.82rem",
            fontWeight: 700,
            background: toast.type === "ok" ? "#ECFDF5" : "#FEF2F2",
            border: toast.type === "ok" ? "1px solid #A7F3D0" : "1px solid #FECACA",
            color: toast.type === "ok" ? "#065F46" : "#B91C1C",
          }}
        >
          <AdminIcon name={toast.type === "ok" ? "check_circle" : "alert_triangle"} size={16} />
          <span>{toast.text}</span>
        </div>
      )}

      {loading ? (
        <div className="ta-notion-doc" style={{ textAlign: "center", padding: 36, color: "#64748B", borderColor: "#E5E7EB" }}>
          กำลังโหลดคลังรูปภาพจาก Supabase...
        </div>
      ) : filtered.length === 0 ? (
        <div className="ta-notion-doc" style={{ textAlign: "center", padding: 36, color: "#64748B", borderColor: "#E5E7EB" }}>
          ไม่พบรูปภาพที่ตรงกับคำค้นหา
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
            gap: 14,
          }}
        >
          {filtered.map((item) => (
            <div
              key={item.name}
              style={{
                background: "#FFFFFF",
                border: "1px solid #E5E7EB",
                borderRadius: 12,
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <a href={item.url} target="_blank" rel="noopener noreferrer" style={{ display: "block", background: "#F1F5F9" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt={item.name}
                  loading="lazy"
                  style={{ width: "100%", height: 150, objectFit: "cover", display: "block" }}
                />
              </a>
              <div style={{ padding: 10, display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
                <div
                  title={item.name}
                  style={{
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    color: "#37352F",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {item.name}
                </div>
                <div style={{ fontSize: "0.68rem", color: "#64748B", display: "flex", justifyContent: "space-between" }}>
                  <span>{formatBytes(item.sizeBytes)}</span>
                  <span>{item.createdAt ? item.createdAt.slice(0, 10) : ""}</span>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: "auto", paddingTop: 4 }}>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(item.url);
                      setToast({ type: "ok", text: `คัดลอก URL "${item.name}" แล้ว` });
                    }}
                    className="ta-ed-inline"
                    style={{
                      flex: "1 1 70px",
                      justifyContent: "center",
                      background: "#F8FAFC",
                      border: "1px solid #E5E7EB",
                      borderRadius: 6,
                      padding: "5px 7px",
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      color: "#0A192F",
                      cursor: "pointer",
                    }}
                  >
                    <AdminIcon name="copy" size={13} />
                    <span>URL</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(`![${item.name}](${item.url})`);
                      setToast({ type: "ok", text: `คัดลอก Markdown ของ "${item.name}" แล้ว` });
                    }}
                    className="ta-ed-inline"
                    style={{
                      flex: "1 1 80px",
                      justifyContent: "center",
                      background: "#F8FAFC",
                      border: "1px solid #E5E7EB",
                      borderRadius: 6,
                      padding: "5px 7px",
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      color: "#0A192F",
                      cursor: "pointer",
                    }}
                  >
                    <AdminIcon name="file_text" size={13} />
                    <span>Markdown</span>
                  </button>
                  {hasActivePost && (
                    <>
                      <button
                        type="button"
                        onClick={() => onUseAsCover(item.url)}
                        className="ta-ed-inline"
                        style={{
                          flex: "1 1 100%",
                          justifyContent: "center",
                          background: "#EFF6FF",
                          color: "#1D4ED8",
                          border: "1px solid #BFDBFE",
                          borderRadius: 6,
                          padding: "5px 7px",
                          fontSize: "0.7rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <AdminIcon name="image" size={13} />
                        <span>ใช้เป็นรูปปกบทความที่เปิดอยู่</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onInsertIntoMarkdown(item.url, "ภาพประกอบบทความ FareTarget")}
                        className="ta-ed-inline"
                        style={{
                          flex: "1 1 100%",
                          justifyContent: "center",
                          background: "#ECFDF5",
                          color: "#065F46",
                          border: "1px solid #A7F3D0",
                          borderRadius: 6,
                          padding: "5px 7px",
                          fontSize: "0.7rem",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        <AdminIcon name="plus" size={13} />
                        <span>แทรกลงท้ายเนื้อหาบทความ</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDelete(item.name)}
                    aria-label={`ลบรูป ${item.name}`}
                    className="ta-ed-inline"
                    style={{
                      justifyContent: "center",
                      background: "#FEF2F2",
                      color: "#DC2626",
                      border: "1px solid #FECACA",
                      borderRadius: 6,
                      padding: "5px 8px",
                      fontSize: "0.7rem",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <AdminIcon name="trash" size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
