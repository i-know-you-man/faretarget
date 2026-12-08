"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  FacebookContentPillar,
  FacebookPublishResult,
  GroupCopilotDealCard,
  GroupCopilotResponse,
  SocialPostQueueItem,
} from "@/lib/facebook-social";
import type { BangkokClockNow, SocialScheduleRule } from "@/lib/social-scheduler";
import {
  formatPlaceLabelWithCode,
  type ParsedGroupQuestion,
  parseGroupFlightQuestionDeterministic,
  resolvePlaceLabelTh,
} from "@/lib/group-question-parser";
import { formatThaiShortDateCe } from "@/lib/i18n";
import { SEO_ROUTE_GUIDES } from "@/lib/seo-routes";
import type { SmartPlusDays, TripType } from "@/lib/types";
import { addDaysIso, getBangkokTodayIso, isValidIsoDate } from "@/lib/validation";
import { AdminIcon } from "@/components/AdminEditorialIcons";

const SAMPLE_GROUP_QUESTIONS = [
  "หาตั๋วไปกลับ สุวรรณภูมิ-อุบล 30หรือ31ก็ได้ค่ะ ขากลับวันที่3",
  "หาตั๋วเครื่องบินไปฮ่องกง 8-10/1/27 2 ใบ",
  "หาตั๋วจากโตเกียวกลับไทย 15/2/27 เที่ยวเดียว",
  "หาตั๋วจากภูเก็ตไปสิงคโปร์ 19-21/2/27 3 ท่าน",
  "หาตั๋วไปดานัง 5/2/27 ขาเดียว 2 ใบ",
];

/**
 * Converts an SVG/PNG OG Card URL into a crisp 1200x630 PNG Blob directly in the browser.
 * Uses 0ms server WASM CPU and avoids broken image / 503 errors on Cloudflare.
 */
async function renderCardUrlToPngBlob(cardUrl: string): Promise<Blob> {
  const resp = await fetch(cardUrl, { cache: "no-store" });
  if (!resp.ok) throw new Error(`โหลดรูปการ์ดไม่สำเร็จ (HTTP ${resp.status})`);
  const ctype = (resp.headers.get("content-type") || "").toLowerCase();
  if (ctype.includes("image/png")) {
    return await resp.blob();
  }

  const svgText = await resp.text();
  const svgBlob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
  const blobUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = "anonymous";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("ไม่สามารถเรนเดอร์รูปการ์ด SVG เป็น PNG ได้"));
      el.src = blobUrl;
    });

    const isSquare = cardUrl.includes("ratio=1:1") || cardUrl.includes("size=square");
    const targetW = img.naturalWidth > 0 ? img.naturalWidth : isSquare ? 1080 : 1200;
    const targetH = img.naturalHeight > 0 ? img.naturalHeight : isSquare ? 1080 : 630;
    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    ctx.drawImage(img, 0, 0, targetW, targetH);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("แปลงเป็นไฟล์ PNG ไม่สำเร็จ"))),
        "image/png",
        0.96
      );
    });
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

const CONTENT_PILLARS: Array<{
  id: FacebookContentPillar;
  title: string;
  badge: string;
  desc: string;
}> = [
  {
    id: "daily_deal",
    title: "1. ตั๋วถูกประจำวัน (Daily Fare Alert)",
    badge: "40% • Reach สูงสุด",
    desc: "สแกนหาวันเดินทางราคาต่ำสุดในรอบ ±3 วัน พร้อมการ์ดตั๋ว PNG และลิงก์จองในคอมเมนต์แรก",
  },
  {
    id: "split_hack",
    title: "2. ทริคเทียบจองรวม vs ซื้อแยกขา (Split-Ticket Hack)",
    badge: "25% • จุดขายเฉพาะ FareTarget",
    desc: "เปรียบเทียบราคาซื้อแยกขาไป-กลับ vs จองรวมบุ๊กกิ้งเดียว โชว์ส่วนต่างที่ประหยัดได้",
  },
  {
    id: "airport_compare",
    title: "3. เรดาร์เทียบหลายสนามบิน (Multi-Airport Radar)",
    badge: "20% • สายวางแผนเที่ยว",
    desc: "เทียบขึ้นสุวรรณภูมิ (BKK) vs ดอนเมือง (DMK) หรือลงสนามบินคู่ขนาน เช่น NRT vs HND",
  },
  {
    id: "long_haul_deal",
    title: "4. ดีลบินไกล ยุโรป/อเมริกา (Long-Haul Deal)",
    badge: "รอบค่ำ • ข้ามทวีป",
    desc: "คัดตั๋วบินไกลโซนยุโรป อเมริกา และออสเตรเลีย ที่ราคาต่ำกว่าเกณฑ์อ้างอิง",
  },
  {
    id: "weekend_escape",
    title: "5. ทริปสั้นบินใกล้ (Weekend Escape)",
    badge: "บินใกล้ • เที่ยววันหยุด",
    desc: "คัดเส้นทางเอเชียใกล้ไทย บิน 2–4 ชม. เหมาะกับทริปสั้นวันหยุดสุดสัปดาห์",
  },
];

const DAY_OF_WEEK_OPTIONS: Array<{ value: number; label: string }> = [
  { value: -1, label: "ทุกวัน (จันทร์–อาทิตย์)" },
  { value: 1, label: "วันจันทร์" },
  { value: 2, label: "วันอังคาร" },
  { value: 3, label: "วันพุธ" },
  { value: 4, label: "วันพฤหัสบดี" },
  { value: 5, label: "วันศุกร์" },
  { value: 6, label: "วันเสาร์" },
  { value: 0, label: "วันอาทิตย์" },
];

function getDayLabelTh(day: number): string {
  return DAY_OF_WEEK_OPTIONS.find((d) => d.value === day)?.label || "ทุกวัน";
}

type FacebookSubTab = "group_copilot" | "page_autopost" | "schedule_manager";

const FB_SUB_QUERY_TO_TAB: Record<string, FacebookSubTab> = {
  scanner: "group_copilot",
  group_copilot: "group_copilot",
  deals: "page_autopost",
  page_autopost: "page_autopost",
  schedule: "schedule_manager",
  schedule_manager: "schedule_manager",
};

const FB_TAB_TO_SUB_QUERY: Record<FacebookSubTab, string> = {
  group_copilot: "scanner",
  page_autopost: "deals",
  schedule_manager: "schedule",
};

function readFbSubTabFromUrl(): FacebookSubTab {
  if (typeof window === "undefined") return "group_copilot";
  const raw = new URLSearchParams(window.location.search).get("sub")?.trim().toLowerCase() || "";
  return FB_SUB_QUERY_TO_TAB[raw] || "group_copilot";
}

export function AdminFacebookPanel() {
  const [subTab, setSubTab] = useState<FacebookSubTab>(readFbSubTabFromUrl);
  const [toastMsg, setToastMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const nextSub = FB_TAB_TO_SUB_QUERY[subTab];
    url.searchParams.set("tab", "facebook");
    url.searchParams.set("sub", nextSub);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, [subTab]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      setSubTab(readFbSubTabFromUrl());
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // --- Group Copilot State ---
  const initialQuestion = "หาตั๋วเครื่องบินไปฮ่องกง 8-10/1/27 2 ใบ";
  const initialParsed = useMemo(
    () => parseGroupFlightQuestionDeterministic(initialQuestion, 0),
    []
  );
  const [questionText, setQuestionText] = useState(initialQuestion);
  const [debouncedQuestionText, setDebouncedQuestionText] = useState(initialQuestion);
  const [overrideOrigin, setOverrideOrigin] = useState("");
  const [overrideDest, setOverrideDest] = useState("");
  const [overrideDepDate, setOverrideDepDate] = useState(initialParsed.depDate);
  const [overrideRetDate, setOverrideRetDate] = useState(
    initialParsed.tripType === "Round-trip" && initialParsed.retDate
      ? initialParsed.retDate
      : ""
  );
  const [overrideTripType, setOverrideTripType] = useState<"" | TripType>("");
  const [overrideAdults, setOverrideAdults] = useState<string>("");
  const [overridePlusDays, setOverridePlusDays] = useState<SmartPlusDays>(0);
  const [aiParsedResult, setAiParsedResult] = useState<ParsedGroupQuestion | null>(null);
  const [aiParsing, setAiParsing] = useState(false);
  const [aiParseHint, setAiParseHint] = useState<{
    mode: "ai" | "local" | "warn";
    text: string;
  } | null>(null);

  const manualDatesDirtyRef = useRef(false);
  const aiAbortRef = useRef<AbortController | null>(null);
  const lastAutoAiQueryRef = useRef("");
  const latestQuestionRef = useRef(initialQuestion);

  useEffect(() => {
    latestQuestionRef.current = questionText;
  }, [questionText]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuestionText(questionText);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [questionText]);

  const resetManualOverrides = useCallback(() => {
    manualDatesDirtyRef.current = false;
    setOverrideOrigin("");
    setOverrideDest("");
    setOverrideTripType("");
    setOverrideAdults("");
    setOverridePlusDays(0);
    setAiParsedResult(null);
    setAiParseHint(null);
  }, []);

  const runAiParseQuestion = useCallback(
    async (qText: string, manualTrigger: boolean) => {
      const cleanQ = qText.trim();
      if (!cleanQ) {
        if (manualTrigger) {
          showToast("err", "กรุณาวางข้อความคำถามก่อนให้ AI แกะโจทย์");
        }
        return;
      }

      aiAbortRef.current?.abort();
      const ctrl = new AbortController();
      aiAbortRef.current = ctrl;
      setAiParsing(true);
      if (manualTrigger) {
        setAiParseHint(null);
      }

      try {
        const resp = await fetch("/api/admin/social/parse-question", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify({
            question: cleanQ,
            plusDays: overridePlusDays,
          }),
        });
        const json = (await resp.json()) as {
          ok?: boolean;
          usedAi?: boolean;
          aiError?: string;
          parsed?: ParsedGroupQuestion;
          error?: string;
        };

        if (ctrl.signal.aborted || latestQuestionRef.current.trim() !== cleanQ) {
          return;
        }

        if (!resp.ok || !json.parsed) {
          if (manualTrigger) {
            setAiParseHint({
              mode: "warn",
              text: json.error || "เรียก AI แกะโจทย์ไม่สำเร็จ (ใช้ผล Local Parser แทน)",
            });
          }
          return;
        }

        if (manualTrigger) {
          manualDatesDirtyRef.current = false;
          setOverrideOrigin("");
          setOverrideDest("");
          setOverrideTripType("");
          setOverrideAdults("");
        }

        if (json.usedAi) {
          setAiParsedResult(json.parsed);
          if (!manualDatesDirtyRef.current || manualTrigger) {
            setOverrideDepDate(json.parsed.depDate);
            setOverrideRetDate(
              json.parsed.tripType === "Round-trip" && json.parsed.retDate
                ? json.parsed.retDate
                : ""
            );
          }
          if (
            typeof json.parsed.suggestedPlusDays === "number" &&
            [0, 1, 2, 3].includes(json.parsed.suggestedPlusDays) &&
            (manualTrigger || overridePlusDays === 0)
          ) {
            setOverridePlusDays(json.parsed.suggestedPlusDays as SmartPlusDays);
          }
          setAiParseHint({
            mode: "ai",
            text: "AI แกะโจทย์และอัปเดตวันไป-วันกลับให้แล้ว",
          });
        } else {
          setAiParsedResult(null);
          if (!manualDatesDirtyRef.current || manualTrigger) {
            setOverrideDepDate(json.parsed.depDate);
            setOverrideRetDate(
              json.parsed.tripType === "Round-trip" && json.parsed.retDate
                ? json.parsed.retDate
                : ""
            );
          }
          setAiParseHint({
            mode: manualTrigger ? "warn" : "local",
            text:
              json.aiError ||
              "ใช้ผลการแกะโจทย์จาก Local Regex Parser",
          });
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        if (manualTrigger) {
          setAiParseHint({
            mode: "warn",
            text: "เชื่อมต่อ AI ไม่สำเร็จ กำลังใช้ผลจาก Local Parser แทน",
          });
        }
      } finally {
        if (!ctrl.signal.aborted) {
          setAiParsing(false);
        }
      }
    },
    [overridePlusDays]
  );

  // Sync deterministic dates into วันไป / วันกลับ inputs and trigger AI fallback when Regex needs help
  useEffect(() => {
    const cleanDebounced = debouncedQuestionText.trim();
    if (!cleanDebounced) {
      if (!manualDatesDirtyRef.current) {
        setOverrideDepDate("");
        setOverrideRetDate("");
      }
      return;
    }

    const det = parseGroupFlightQuestionDeterministic(cleanDebounced, overridePlusDays);
    if (!manualDatesDirtyRef.current) {
      setOverrideDepDate(det.depDate);
      setOverrideRetDate(det.tripType === "Round-trip" && det.retDate ? det.retDate : "");
    }

    if (
      det.needsAiFallback &&
      cleanDebounced.length >= 5 &&
      lastAutoAiQueryRef.current !== cleanDebounced
    ) {
      lastAutoAiQueryRef.current = cleanDebounced;
      void runAiParseQuestion(cleanDebounced, false);
    }
  }, [debouncedQuestionText, overridePlusDays, runAiParseQuestion]);

  const [scanningCopilot, setScanningCopilot] = useState(false);
  const [copilotData, setCopilotData] = useState<GroupCopilotResponse | null>(null);
  const [selectedCardMode, setSelectedCardMode] = useState<"oneway" | "roundtrip" | "exact">("oneway");
  const [copyingImage, setCopyingImage] = useState(false);
  const [showGroupTips, setShowGroupTips] = useState(false);

  // Live Pre-Scan Understanding Summary (Hybrid: Deterministic + AI Fallback + immediate manual date overrides)
  const liveParsedPreview = useMemo(() => {
    const cleanDebounced = (debouncedQuestionText || "").trim();
    const useAiBase =
      aiParsedResult &&
      aiParsedResult.rawQuestion.trim() === cleanDebounced;
    const base = useAiBase
      ? { ...aiParsedResult, plusDays: overridePlusDays }
      : parseGroupFlightQuestionDeterministic(cleanDebounced || "หาตั๋วเครื่องบิน", overridePlusDays);
    const origin = overrideOrigin.trim() ? overrideOrigin.trim().toUpperCase() : base.origin;
    const dest = overrideDest.trim() ? overrideDest.trim().toUpperCase() : base.dest;
    const tripType: TripType = overrideTripType || base.tripType;
    const depDate =
      overrideDepDate.trim() && isValidIsoDate(overrideDepDate.trim())
        ? overrideDepDate.trim()
        : base.depDate;
    const retDate =
      tripType === "One-way"
        ? null
        : overrideRetDate.trim() && isValidIsoDate(overrideRetDate.trim())
          ? overrideRetDate.trim()
          : base.retDate || addDaysIso(depDate, 3);
    const adults = overrideAdults ? Math.max(1, Math.min(9, Number(overrideAdults))) : base.adults;

    return {
      ...base,
      origin,
      originLabelTh: overrideOrigin.trim() ? resolvePlaceLabelTh(origin) : base.originLabelTh,
      dest,
      destLabelTh: overrideDest.trim() ? resolvePlaceLabelTh(dest) : base.destLabelTh,
      tripType,
      depDate,
      altDepDate: manualDatesDirtyRef.current || useAiBase ? null : base.altDepDate || null,
      altDepDateTh:
        !manualDatesDirtyRef.current && !useAiBase && base.altDepDate
          ? formatThaiShortDateCe(base.altDepDate, "th")
          : null,
      retDate,
      depDateTh: formatThaiShortDateCe(depDate, "th"),
      retDateTh: retDate ? formatThaiShortDateCe(retDate, "th") : null,
      adults,
      plusDays: overridePlusDays,
    };
  }, [
    debouncedQuestionText,
    aiParsedResult,
    overrideOrigin,
    overrideDest,
    overrideDepDate,
    overrideRetDate,
    overrideTripType,
    overrideAdults,
    overridePlusDays,
  ]);

  // --- Facebook Page Auto-Post State ---
  const [selectedPillar, setSelectedPillar] = useState<FacebookContentPillar>("daily_deal");
  const [selectedRouteSlug, setSelectedRouteSlug] = useState<string>(SEO_ROUTE_GUIDES[5]?.slug || "bkk-to-hkg");
  const [generatingDraft, setGeneratingDraft] = useState(false);
  const [publishingFb, setPublishingFb] = useState(false);
  const [fbGraphConfigured, setFbGraphConfigured] = useState(false);
  const [activeDraft, setActiveDraft] = useState<SocialPostQueueItem | null>(null);
  const [queueHistory, setQueueHistory] = useState<SocialPostQueueItem[]>([]);
  const [lastPublishResult, setLastPublishResult] = useState<FacebookPublishResult | null>(null);

  const showToast = (type: "ok" | "err", text: string) => {
    setToastMsg({ type, text });
  };

  const loadSocialQueue = useCallback(async () => {
    try {
      const resp = await fetch("/api/admin/social/daily-deal", { cache: "no-store" });
      if (!resp.ok) return;
      const json = (await resp.json()) as {
        fbGraphConfigured?: boolean;
        items?: SocialPostQueueItem[];
      };
      setFbGraphConfigured(Boolean(json.fbGraphConfigured));
      if (Array.isArray(json.items)) {
        setQueueHistory(json.items);
        if (!activeDraft && json.items.length > 0) {
          setActiveDraft(json.items[0]);
        }
      }
    } catch {
      // Non-fatal
    }
  }, [activeDraft]);

  useEffect(() => {
    void loadSocialQueue();
  }, [loadSocialQueue]);

  // --- Schedule Manager State ---
  const [scheduleRules, setScheduleRules] = useState<SocialScheduleRule[]>([]);
  const [scheduleTableMissing, setScheduleTableMissing] = useState(false);
  const [bangkokClock, setBangkokClock] = useState<BangkokClockNow | null>(null);
  const [cronSecretConfigured, setCronSecretConfigured] = useState(false);
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [runningTickId, setRunningTickId] = useState<string | null>(null);

  const [newRuleLabel, setNewRuleLabel] = useState("");
  const [newRuleDay, setNewRuleDay] = useState<number>(1);
  const [newRuleTime, setNewRuleTime] = useState("15:00");
  const [newRulePillar, setNewRulePillar] = useState<
    "daily_deal" | "split_hack" | "airport_compare" | "long_haul_deal" | "weekend_escape"
  >("daily_deal");
  const [newRuleDest, setNewRuleDest] = useState("");
  const [newRuleCooldown, setNewRuleCooldown] = useState(7);
  const [newRuleAutoPublish, setNewRuleAutoPublish] = useState(true);
  const [scheduledQueueItems, setScheduledQueueItems] = useState<SocialPostQueueItem[]>([]);
  const [queueSchemaMissing, setQueueSchemaMissing] = useState(false);
  const [editingQueueId, setEditingQueueId] = useState<string | null>(null);
  const [editingQueueCaption, setEditingQueueCaption] = useState("");
  const [editingQueueFirstComment, setEditingQueueFirstComment] = useState("");
  const [editingQueueDateTime, setEditingQueueDateTime] = useState("");
  const [savingQueueEditId, setSavingQueueEditId] = useState<string | null>(null);
  const [publishingQueueId, setPublishingQueueId] = useState<string | null>(null);

  const loadScheduleRules = useCallback(async () => {
    setLoadingSchedules(true);
    try {
      const [resp, blogQueueResp] = await Promise.all([
        fetch("/api/admin/social/schedules", { cache: "no-store" }),
        fetch("/api/admin/social/blog-queue", { cache: "no-store" }).catch(() => null),
      ]);
      if (resp.ok) {
        const json = (await resp.json()) as {
          rules?: SocialScheduleRule[];
          tableMissing?: boolean;
          bangkokNow?: BangkokClockNow;
          fbGraphConfigured?: boolean;
          cronSecretConfigured?: boolean;
        };
        if (Array.isArray(json.rules)) setScheduleRules(json.rules);
        setScheduleTableMissing(Boolean(json.tableMissing));
        if (json.bangkokNow) setBangkokClock(json.bangkokNow);
        if (typeof json.fbGraphConfigured === "boolean") setFbGraphConfigured(json.fbGraphConfigured);
        if (typeof json.cronSecretConfigured === "boolean") setCronSecretConfigured(json.cronSecretConfigured);
      }
      if (blogQueueResp && blogQueueResp.ok) {
        const bJson = (await blogQueueResp.json()) as {
          scheduledItems?: SocialPostQueueItem[];
          schemaMissing?: boolean;
        };
        if (Array.isArray(bJson.scheduledItems)) {
          setScheduledQueueItems(bJson.scheduledItems);
        }
        if (typeof bJson.schemaMissing === "boolean") {
          setQueueSchemaMissing(bJson.schemaMissing);
        }
      }
    } catch {
      // Non-fatal
    } finally {
      setLoadingSchedules(false);
    }
  }, []);

  useEffect(() => {
    if (subTab === "schedule_manager") {
      void loadScheduleRules();
    }
  }, [subTab, loadScheduleRules]);

  const handleSaveScheduleRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSchedule(true);
    try {
      const resp = await fetch("/api/admin/social/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: newRuleLabel.trim() || `${getDayLabelTh(newRuleDay)} ${newRuleTime} น.`,
          enabled: true,
          day_of_week: newRuleDay,
          post_time: newRuleTime,
          pillar: newRulePillar,
          origin: "BKK,DMK",
          dest: newRuleDest,
          cooldown_days: newRuleCooldown,
          auto_publish: newRuleAutoPublish,
        }),
      });
      const json = (await resp.json()) as { rule?: SocialScheduleRule; tableMissing?: boolean; error?: string };
      if (!resp.ok || !json.rule) {
        showToast("err", json.error || "บันทึกตารางเวลาไม่สำเร็จ");
        return;
      }
      setNewRuleLabel("");
      await loadScheduleRules();
      showToast("ok", `เพิ่มตารางโพสต์ "${json.rule.label}" เวลา ${json.rule.post_time} น. เรียบร้อยแล้ว`);
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleToggleScheduleRule = async (rule: SocialScheduleRule) => {
    try {
      const resp = await fetch("/api/admin/social/schedules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: rule.id, enabled: !rule.enabled }),
      });
      if (resp.ok) {
        await loadScheduleRules();
        showToast("ok", !rule.enabled ? `เปิดใช้งาน "${rule.label || rule.post_time}" แล้ว` : `ปิดใช้งาน "${rule.label || rule.post_time}" ชั่วคราวแล้ว`);
      }
    } catch {
      showToast("err", "อัปเดตสถานะไม่สำเร็จ");
    }
  };

  const handleDeleteScheduleRule = async (rule: SocialScheduleRule) => {
    try {
      const resp = await fetch(`/api/admin/social/schedules?id=${encodeURIComponent(rule.id)}`, {
        method: "DELETE",
      });
      if (resp.ok) {
        await loadScheduleRules();
        showToast("ok", `ลบตารางเวลา "${rule.label || rule.post_time}" แล้ว`);
      }
    } catch {
      showToast("err", "ลบตารางเวลาไม่สำเร็จ");
    }
  };

  const handleRunScheduleTick = async (forceRuleId?: string) => {
    setRunningTickId(forceRuleId || "__all__");
    try {
      const resp = await fetch("/api/admin/social/tick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(forceRuleId ? { forceRuleId } : {}),
      });
      const json = (await resp.json()) as {
        dueRulesCount?: number;
        executed?: Array<{ label: string; dest: string; status: string; postId?: string; error?: string }>;
        queuedPostsExecuted?: Array<{ title: string; status: string; postId?: string; error?: string }>;
        error?: string;
      };
      if (!resp.ok) {
        showToast("err", json.error || "รันตารางเวลาไม่สำเร็จ");
        return;
      }
      await loadScheduleRules();
      await loadSocialQueue();
      const count = (json.executed?.length || 0) + (json.queuedPostsExecuted?.length || 0);
      if (count === 0) {
        showToast("ok", "ตรวจสอบแล้ว: ยังไม่มีรอบเวลาหรือคิวโพสต์ที่ถึงกำหนดในเวลานี้");
      } else {
        const rulePart = (json.executed || []).map((x) => `${x.dest} (${x.status})`);
        const queuePart = (json.queuedPostsExecuted || []).map((x) => `${x.title} (${x.status})`);
        showToast("ok", `รันสำเร็จ ${count} รายการ: ${[...rulePart, ...queuePart].join(", ")}`);
      }
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "รันตารางเวลาไม่สำเร็จ");
    } finally {
      setRunningTickId(null);
    }
  };

  const handleAddPreset4Daily = async () => {
    setSavingSchedule(true);
    try {
      const presets: Array<{
        label: string;
        post_time: string;
        pillar: "daily_deal" | "split_hack" | "airport_compare" | "long_haul_deal" | "weekend_escape";
      }> = [
        { label: "รอบเช้า 09:00 • ตั๋วถูกประจำวัน", post_time: "09:00", pillar: "daily_deal" },
        { label: "รอบเที่ยง 12:30 • ทริคจองแยกขา", post_time: "12:30", pillar: "split_hack" },
        { label: "รอบเย็น 17:30 • เทียบหลายสนามบิน", post_time: "17:30", pillar: "airport_compare" },
        { label: "รอบค่ำ 20:30 • ดีลบินไกล ยุโรป/อเมริกา", post_time: "20:30", pillar: "long_haul_deal" },
      ];
      let addedCount = 0;
      for (const p of presets) {
        const exists = scheduleRules.some(
          (r) => r.day_of_week === -1 && r.post_time === p.post_time && r.pillar === p.pillar
        );
        if (exists) continue;
        await fetch("/api/admin/social/schedules", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...p,
            enabled: true,
            day_of_week: -1,
            origin: "BKK,DMK",
            dest: "",
            cooldown_days: 7,
            auto_publish: true,
          }),
        });
        addedCount += 1;
      }
      await loadScheduleRules();
      showToast(
        "ok",
        addedCount > 0
          ? `เพิ่มสูตรโพสต์ ${addedCount} รอบ (09:00, 12:30, 17:30, 20:30) เรียบร้อยแล้ว`
          : "มีสูตร 4 รอบ/วันครบอยู่แล้ว (ไม่เพิ่มซ้ำ)"
      );
    } catch {
      showToast("err", "เพิ่มสูตรตั้งเวลาไม่สำเร็จ");
    } finally {
      setSavingSchedule(false);
    }
  };

  const toBangkokDateTimeInput = (iso: string | null | undefined): string => {
    const dt = iso ? new Date(iso) : new Date(Date.now() + 2 * 60 * 60 * 1000);
    const validDt = Number.isNaN(dt.getTime()) ? new Date(Date.now() + 2 * 60 * 60 * 1000) : dt;
    const parts = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Bangkok",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(validDt);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || "00";
    return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
  };

  const formatBangkokDateLabel = (iso: string | null | undefined): string => {
    if (!iso) return "-";
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return String(iso);
    return (
      new Intl.DateTimeFormat("th-TH", {
        timeZone: "Asia/Bangkok",
        day: "numeric",
        month: "short",
        year: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(dt) + " น."
    );
  };

  const handleStartEditScheduledQueue = (item: SocialPostQueueItem) => {
    setEditingQueueId(item.id);
    setEditingQueueCaption(item.caption_text || "");
    setEditingQueueFirstComment(item.first_comment_text || "");
    setEditingQueueDateTime(toBangkokDateTimeInput(item.scheduled_for || item.dep_date));
  };

  const handleSaveScheduledQueueEdit = async (item: SocialPostQueueItem) => {
    setSavingQueueEditId(item.id);
    try {
      const resp = await fetch("/api/admin/social/blog-queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          queueId: item.id,
          slug: item.share_code,
          title: item.title,
          imageUrl: item.image_url,
          captionText: editingQueueCaption,
          firstCommentText: editingQueueFirstComment,
          scheduleMode: "manual",
          manualDateTime: editingQueueDateTime,
        }),
      });
      const json = (await resp.json()) as {
        ok?: boolean;
        schemaMissing?: boolean;
        slotLabel?: string;
        error?: string;
      };
      if (!resp.ok || !json.ok) {
        showToast("err", json.error || "อัปเดตคิวโพสต์ไม่สำเร็จ");
        return;
      }
      if (json.schemaMissing) setQueueSchemaMissing(true);
      setEditingQueueId(null);
      await loadScheduleRules();
      await loadSocialQueue();
      showToast("ok", `บันทึกการแก้ไขคิว "${item.title}" (${json.slotLabel || "อัปเดตแล้ว"})`);
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "อัปเดตคิวโพสต์ไม่สำเร็จ");
    } finally {
      setSavingQueueEditId(null);
    }
  };

  const handlePostScheduledQueueNow = async (item: SocialPostQueueItem) => {
    setPublishingQueueId(item.id);
    try {
      const resp = await fetch("/api/admin/social/blog-queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "post_now",
          queueId: item.id,
          confirmDuplicate: true,
        }),
      });
      const json = (await resp.json()) as {
        ok?: boolean;
        postId?: string;
        warning?: string;
        error?: string;
      };
      if (!resp.ok || !json.ok) {
        showToast("err", json.error || "โพสต์ลง Facebook ทันทีไม่สำเร็จ");
        return;
      }
      await loadScheduleRules();
      await loadSocialQueue();
      showToast(
        "ok",
        `โพสต์ "${item.title}" ลง Facebook สำเร็จแล้ว (${json.postId || "-"})${
          json.warning ? ` • คอมเมนต์แรก: ${json.warning}` : " พร้อมแนบลิงก์คอมเมนต์แรก"
        }`
      );
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "โพสต์ลง Facebook ไม่สำเร็จ");
    } finally {
      setPublishingQueueId(null);
    }
  };

  const handleDeleteScheduledQueueItem = async (item: SocialPostQueueItem) => {
    try {
      const resp = await fetch(`/api/admin/social/blog-queue?id=${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      if (!resp.ok) {
        showToast("err", "ลบรายการคิวไม่สำเร็จ");
        return;
      }
      if (editingQueueId === item.id) setEditingQueueId(null);
      await loadScheduleRules();
      await loadSocialQueue();
      showToast("ok", `ลบคิวโพสต์ "${item.title}" แล้ว`);
    } catch {
      showToast("err", "ลบรายการคิวไม่สำเร็จ");
    }
  };

  const handleDedupeScheduleRules = async () => {
    const seen = new Set<string>();
    const toDelete: SocialScheduleRule[] = [];
    for (const r of scheduleRules) {
      const key = `${r.day_of_week}|${r.post_time}|${r.pillar}|${r.dest}`;
      if (seen.has(key)) toDelete.push(r);
      else seen.add(key);
    }
    if (toDelete.length === 0) {
      showToast("ok", "ไม่มีรอบเวลาที่ซ้ำกัน");
      return;
    }
    setSavingSchedule(true);
    try {
      for (const d of toDelete) {
        await fetch(`/api/admin/social/schedules?id=${encodeURIComponent(d.id)}`, {
          method: "DELETE",
        });
      }
      await loadScheduleRules();
      showToast("ok", `ลบรายการซ้ำออก ${toDelete.length} รอบเรียบร้อยแล้ว`);
    } catch {
      showToast("err", "ลบรายการซ้ำไม่สำเร็จ");
    } finally {
      setSavingSchedule(false);
    }
  };

  // Run Group Copilot Scan
  const handleRunGroupCopilot = async (
    e?: React.FormEvent,
    customQuestion?: string,
    ignoreOverrides = false
  ) => {
    if (e) e.preventDefault();
    const qToUse = customQuestion ?? questionText;
    if (!qToUse.trim() && (ignoreOverrides || !overrideDest.trim())) {
      showToast("err", "กรุณาวางข้อความคำถามจากกลุ่ม Facebook ก่อนกดสแกน");
      return;
    }

    setScanningCopilot(true);
    setToastMsg(null);
    try {
      const matchingAi =
        !ignoreOverrides &&
        aiParsedResult &&
        aiParsedResult.rawQuestion.trim() === qToUse.trim()
          ? aiParsedResult
          : null;
      const resp = await fetch("/api/admin/social/group-copilot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: qToUse,
          origin: ignoreOverrides ? undefined : overrideOrigin.trim() || matchingAi?.origin || undefined,
          dest: ignoreOverrides ? undefined : overrideDest.trim() || matchingAi?.dest || undefined,
          depDate: ignoreOverrides ? undefined : overrideDepDate.trim() || matchingAi?.depDate || undefined,
          retDate: ignoreOverrides ? undefined : overrideRetDate.trim() || matchingAi?.retDate || undefined,
          tripType: ignoreOverrides ? undefined : overrideTripType || matchingAi?.tripType || undefined,
          adults: ignoreOverrides ? undefined : overrideAdults ? Number(overrideAdults) : matchingAi?.adults || undefined,
          plusDays: ignoreOverrides ? 0 : overridePlusDays,
        }),
      });
      const json = (await resp.json()) as GroupCopilotResponse & { error?: string };
      if (!resp.ok || json.error) {
        showToast("err", json.error || "สแกนหาคำตอบไม่สำเร็จ");
        return;
      }
      setCopilotData(json);
      setSelectedCardMode(json.parsed.tripType === "One-way" ? "roundtrip" : "oneway");
      showToast(
        "ok",
        `สแกนเสร็จสมบูรณ์ พบราคาดีที่สุดวันที่ ${json.bestOverallDeal.depDateTh} (${json.bestOverallDeal.pricePerAdultThb.toLocaleString("en-US")} บาท)`
      );
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการเชื่อมต่อ");
    } finally {
      setScanningCopilot(false);
    }
  };

  const getActiveCopilotCard = (): GroupCopilotDealCard | null => {
    if (!copilotData) return null;
    if (selectedCardMode === "oneway" && copilotData.bestOneWayOutDeal) {
      return copilotData.bestOneWayOutDeal;
    }
    if (selectedCardMode === "exact" && copilotData.exactDateDeal) {
      return copilotData.exactDateDeal;
    }
    return copilotData.bestOverallDeal;
  };

  // Copy PNG Image directly to system clipboard (converts SVG -> 1200x630 PNG in browser)
  const handleCopyImageToClipboard = async (imgUrl: string) => {
    setCopyingImage(true);
    try {
      const pngBlob = await renderCardUrlToPngBlob(imgUrl);

      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })]);
        showToast(
          "ok",
          "คัดลอกรูปการ์ดตั๋ว PNG ลง Clipboard แล้ว — สลับไปช่องคอมเมนต์ Facebook แล้วกด Ctrl+V ได้เลย"
        );
      } else {
        throw new Error("เบราว์เซอร์นี้ไม่รองรับการคัดลอกรูปลง Clipboard กรุณากดปุ่มดาวน์โหลดรูป PNG แทน");
      }
    } catch (err) {
      showToast(
        "err",
        err instanceof Error ? err.message : "คัดลอกรูปไม่สำเร็จ กรุณากดดาวน์โหลดไฟล์ PNG แทน"
      );
    } finally {
      setCopyingImage(false);
    }
  };

  const handleDownloadPngCard = async (imgUrl: string, filename: string) => {
    setCopyingImage(true);
    try {
      const pngBlob = await renderCardUrlToPngBlob(imgUrl);
      const url = URL.createObjectURL(pngBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("ok", `ดาวน์โหลดรูปการ์ด ${filename} เรียบร้อยแล้ว`);
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "ดาวน์โหลดรูป PNG ไม่สำเร็จ");
    } finally {
      setCopyingImage(false);
    }
  };

  const handleCopyText = async (txt: string, label: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      showToast("ok", `คัดลอก "${label}" แล้ว`);
    } catch {
      showToast("err", "ไม่สามารถคัดลอกข้อความได้");
    }
  };

  // Generate Daily Deal Draft for Facebook Page
  const handleGeneratePageDraft = async (autoPublish = false) => {
    setGeneratingDraft(true);
    setLastPublishResult(null);
    setToastMsg(null);
    try {
      const resp = await fetch("/api/admin/social/daily-deal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pillar: selectedPillar,
          routeSlug: selectedRouteSlug,
          autoPublish,
        }),
      });
      const json = (await resp.json()) as {
        item?: SocialPostQueueItem;
        publishResult?: FacebookPublishResult | null;
        fbGraphConfigured?: boolean;
        error?: string;
      };
      if (!resp.ok || !json.item) {
        showToast("err", json.error || "สร้างโพสต์ตั๋วถูกประจำวันไม่สำเร็จ");
        return;
      }
      setActiveDraft(json.item);
      setFbGraphConfigured(Boolean(json.fbGraphConfigured));
      if (json.publishResult) {
        setLastPublishResult(json.publishResult);
      }
      await loadSocialQueue();
      showToast(
        "ok",
        autoPublish && json.publishResult?.published
          ? "โพสต์ขึ้นเพจ Facebook FareTarget พร้อมคอมเมนต์แรกเรียบร้อยแล้ว"
          : "สร้างดราฟต์โพสต์ Facebook พร้อมรูปการ์ดตั๋วและคอมเมนต์แรกเรียบร้อยแล้ว"
      );
    } catch (err) {
      showToast("err", err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    } finally {
      setGeneratingDraft(false);
    }
  };

  const handlePublishActiveDraftToFacebook = async () => {
    if (!activeDraft) return;
    setPublishingFb(true);
    setLastPublishResult(null);
    try {
      const resp = await fetch("/api/admin/social/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          queueId: activeDraft.id,
          imageUrl: activeDraft.image_url,
          captionText: activeDraft.caption_text,
          firstCommentText: activeDraft.first_comment_text,
        }),
      });
      const json = (await resp.json()) as { result?: FacebookPublishResult; error?: string };
      if (!resp.ok || !json.result) {
        showToast("err", json.error || "โพสต์ลง Facebook ไม่สำเร็จ");
        return;
      }
      setLastPublishResult(json.result);
      if (json.result.published) {
        showToast("ok", "โพสต์รูปพร้อมวางลิงก์ในคอมเมนต์แรกบนเพจ FareTarget สำเร็จ");
        await loadSocialQueue();
      } else {
        showToast("err", json.result.error || "ยังไม่ได้ตั้งค่า Facebook Page Access Token");
      }
    } finally {
      setPublishingFb(false);
    }
  };

  const activeCard = getActiveCopilotCard();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Light Editorial Sub-Header & Underline Segmented Sub-Tabs */}
      <div className="ta-ed-subtabs-card">
        <div className="ta-ed-subtabs-head">
          <div>
            <h2 className="ta-ed-subtabs-title">
              <AdminIcon name="megaphone" size={18} />
              <span>Facebook Growth &amp; Page Automation</span>
            </h2>
            <p className="ta-ed-subtabs-sub">
              ระบบสแกนตอบคำถามตั๋วในกลุ่ม Facebook, สร้างโพสต์ตั๋วถูกประจำวัน และตั้งเวลาโพสต์อัตโนมัติ
            </p>
          </div>
          <span className="ta-ed-mini-pill">
            {fbGraphConfigured ? "Graph API: เชื่อมต่อแล้ว" : "โหมด Copy & Paste / รอ Token"}
          </span>
        </div>

        <nav className="ta-ed-subtabs-bar" aria-label="Facebook Workspace Tabs">
          <button
            type="button"
            onClick={() => setSubTab("group_copilot")}
            className={`ta-ed-subtab${subTab === "group_copilot" ? " active" : ""}`}
          >
            <AdminIcon name="message_square" size={15} />
            <span>1. สแกนตอบคำถาม</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("page_autopost")}
            className={`ta-ed-subtab${subTab === "page_autopost" ? " active" : ""}`}
          >
            <AdminIcon name="megaphone" size={15} />
            <span>2. ระบบโพสต์ตั๋วถูก</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab("schedule_manager")}
            className={`ta-ed-subtab${subTab === "schedule_manager" ? " active" : ""}`}
          >
            <AdminIcon name="clock" size={15} />
            <span>3. ตั้งเวลาโพสต์</span>
          </button>
        </nav>
      </div>

      {toastMsg && (
        <div
          className="ta-ed-inline"
          style={{
            padding: "11px 14px",
            borderRadius: 10,
            fontWeight: 700,
            fontSize: "0.84rem",
            background: toastMsg.type === "ok" ? "#ECFDF5" : "#FEF2F2",
            border: toastMsg.type === "ok" ? "1px solid #A7F3D0" : "1px solid #FECACA",
            color: toastMsg.type === "ok" ? "#065F46" : "#B91C1C",
          }}
        >
          <AdminIcon name={toastMsg.type === "ok" ? "check_circle" : "alert_triangle"} size={16} />
          <span>{toastMsg.text}</span>
        </div>
      )}

      {subTab === "group_copilot" ? (
        <div className="ta-admin-fb-grid">
          {/* LEFT: Question Input & Quick Examples */}
          <section
            style={{
              background: "#FFFFFF",
              border: "1px solid #E5E7EB",
              borderRadius: 12,
              padding: 18,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div>
              <div style={{ fontWeight: 800, fontSize: "1rem", color: "#0A192F", marginBottom: 4 }}>
                1. วางข้อความคำถามจาก Facebook Group
              </div>
              <p style={{ fontSize: "0.8rem", color: "#475569", margin: 0, lineHeight: 1.5 }}>
                ก๊อปปี้โพสต์ของคนที่ถามหาตั๋วในกลุ่ม (เช่น กลุ่ม &ldquo;ตั๋วเครื่องบินราคาถูก&rdquo;) มาวาง ระบบจะแกะเมือง วันที่ และจำนวนคน แล้วสแกนวันถูกที่สุดในระยะ ±3 วันพร้อมสร้างรูปการ์ดให้ทันที
              </p>
            </div>

            <form onSubmit={(e) => void handleRunGroupCopilot(e)} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <textarea
                rows={3}
                value={questionText}
                onChange={(e) => {
                  const nextText = e.target.value;
                  lastAutoAiQueryRef.current = "";
                  setQuestionText(nextText);
                  resetManualOverrides();
                }}
                placeholder="เช่น หาตั๋วเครื่องบิน กรุงเทพ-ฮานอย&#10;ไป > วันที่ 10/12&#10;กลับ > วันที่ 13/1"
                style={{
                  width: "100%",
                  borderRadius: 12,
                  border: "1.5px solid #CBD5E1",
                  padding: "12px",
                  fontSize: "0.95rem",
                  fontWeight: 600,
                  color: "#0A192F",
                  fontFamily: "inherit",
                }}
              />

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ fontSize: "0.74rem", fontWeight: 600, color: aiParseHint?.mode === "warn" ? "#92400E" : aiParseHint?.mode === "ai" ? "#065F46" : "#64748B" }}>
                  {aiParsing
                    ? "กำลังให้ AI ช่วยแกะข้อความคำถาม..."
                    : aiParseHint
                      ? aiParseHint.text
                      : "รองรับโจทย์หลายบรรทัด และข้ามปีอัตโนมัติ (10/12 → 13/1)"}
                </div>
                <button
                  type="button"
                  disabled={aiParsing || !questionText.trim()}
                  onClick={() => void runAiParseQuestion(questionText, true)}
                  className="ta-ed-btn ta-ed-btn-outline ta-ed-btn-xs"
                  style={{
                    borderColor: "#CBD5E1",
                    color: "#0A192F",
                    fontWeight: 700,
                    cursor: aiParsing ? "wait" : "pointer",
                  }}
                >
                  <AdminIcon name="sparkles" size={13} />
                  <span>{aiParsing ? "กำลังให้ AI แกะโจทย์..." : "ให้ AI แกะโจทย์"}</span>
                </button>
              </div>

              <div>
                <div style={{ fontSize: "0.75rem", fontWeight: 700, color: "#64748B", marginBottom: 6 }}>
                  ตัวอย่างคำถามจริงในกลุ่ม (คลิกเพื่อทดสอบสแกนทันที):
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {SAMPLE_GROUP_QUESTIONS.map((sq) => (
                    <button
                      key={sq}
                      type="button"
                      onClick={() => {
                        const det = parseGroupFlightQuestionDeterministic(sq, 0);
                        lastAutoAiQueryRef.current = sq;
                        setQuestionText(sq);
                        setDebouncedQuestionText(sq);
                        resetManualOverrides();
                        setOverrideDepDate(det.depDate);
                        setOverrideRetDate(det.tripType === "Round-trip" && det.retDate ? det.retDate : "");
                        void handleRunGroupCopilot(undefined, sq, true);
                      }}
                      style={{
                        background: "#F1F5F9",
                        border: "1px solid #CBD5E1",
                        borderRadius: 999,
                        padding: "5px 10px",
                        fontSize: "0.74rem",
                        fontWeight: 600,
                        color: "#1E293B",
                        cursor: "pointer",
                      }}
                    >
                      {sq}
                    </button>
                  ))}
                </div>
              </div>

              <details style={{ background: "#F8FAFC", borderRadius: 10, padding: "8px 12px", border: "1px solid #E5E7EB" }}>
                <summary className="ta-ed-inline" style={{ fontSize: "0.78rem", fontWeight: 700, color: "#334155", cursor: "pointer" }}>
                  <AdminIcon name="sliders" size={14} />
                  <span>ปรับแต่งสนามบิน / วันเดินทางเอง (เผื่อคนถามพิมพ์ไม่ครบ)</span>
                </summary>
                <div className="ta-admin-2col" style={{ marginTop: 10 }}>
                  <div>
                    <label style={{ fontSize: "0.72rem", fontWeight: 700, color: "#475569" }}>ต้นทาง (Origin)</label>
                    <input
                      type="text"
                      value={overrideOrigin}
                      onChange={(e) => setOverrideOrigin(e.target.value)}
                      placeholder="BKK,DMK"
                      style={{ width: "100%", padding: "6px 8px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: "0.8rem" }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "0.72rem", fontWeight: 700, color: "#475569" }}>ปลายทาง (IATA / Macro)</label>
                    <input
                      type="text"
                      value={overrideDest}
                      onChange={(e) => setOverrideDest(e.target.value)}
                      placeholder="เช่น HKG, METRO_TYO"
                      style={{ width: "100%", padding: "6px 8px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: "0.8rem" }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "0.72rem", fontWeight: 700, color: "#475569" }}>วันไป (คลิกเลือกจากปฏิทิน)</label>
                    <input
                      type="date"
                      min={getBangkokTodayIso()}
                      value={overrideDepDate}
                      onClick={(e) => {
                        try {
                          (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
                        } catch {
                          // Fallback to native date click
                        }
                      }}
                      onChange={(e) => {
                        const nextDep = e.target.value;
                        manualDatesDirtyRef.current = true;
                        setOverrideDepDate(nextDep);
                        if (nextDep && overrideRetDate && overrideRetDate < nextDep) {
                          setOverrideRetDate(addDaysIso(nextDep, 2));
                        }
                      }}
                      style={{
                        width: "100%",
                        padding: "6px 8px",
                        borderRadius: 8,
                        border: "1px solid #CBD5E1",
                        fontSize: "0.8rem",
                        background: "#FFFFFF",
                        cursor: "pointer",
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "0.72rem", fontWeight: 700, color: "#475569" }}>วันกลับ (คลิกเลือกจากปฏิทิน)</label>
                    <input
                      type="date"
                      min={overrideDepDate || getBangkokTodayIso()}
                      disabled={overrideTripType === "One-way"}
                      value={overrideTripType === "One-way" ? "" : overrideRetDate}
                      onClick={(e) => {
                        try {
                          (e.currentTarget as HTMLInputElement & { showPicker?: () => void }).showPicker?.();
                        } catch {
                          // Fallback to native date click
                        }
                      }}
                      onChange={(e) => {
                        manualDatesDirtyRef.current = true;
                        setOverrideRetDate(e.target.value);
                      }}
                      style={{
                        width: "100%",
                        padding: "6px 8px",
                        borderRadius: 8,
                        border: "1px solid #CBD5E1",
                        fontSize: "0.8rem",
                        background: overrideTripType === "One-way" ? "#F1F5F9" : "#FFFFFF",
                        cursor: overrideTripType === "One-way" ? "not-allowed" : "pointer",
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "0.72rem", fontWeight: 700, color: "#475569" }}>ประเภททริป</label>
                    <select
                      value={overrideTripType}
                      onChange={(e) => {
                        const nextType = e.target.value as "" | TripType;
                        manualDatesDirtyRef.current = true;
                        setOverrideTripType(nextType);
                        if (nextType === "One-way") {
                          setOverrideRetDate("");
                        } else if (nextType === "Round-trip" && !overrideRetDate) {
                          setOverrideRetDate(addDaysIso(overrideDepDate || liveParsedPreview.depDate, 3));
                        }
                      }}
                      style={{ width: "100%", padding: "6px 8px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: "0.8rem" }}
                    >
                      <option value="">อัตโนมัติตามคำถาม</option>
                      <option value="Round-trip">ไป-กลับ (Round-trip)</option>
                      <option value="One-way">เที่ยวเดียว (One-way)</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: "0.72rem", fontWeight: 700, color: "#475569" }}>จำนวนผู้เดินทาง</label>
                    <input
                      type="number"
                      min={1}
                      max={9}
                      value={overrideAdults}
                      onChange={(e) => setOverrideAdults(e.target.value)}
                      placeholder="อัตโนมัติ"
                      style={{ width: "100%", padding: "6px 8px", borderRadius: 8, border: "1px solid #CBD5E1", fontSize: "0.8rem" }}
                    />
                  </div>
                  <div style={{ gridColumn: "1 / -1", marginTop: 2 }}>
                    <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#475569", marginBottom: 5 }}>
                      ช่วงวันสแกนเทียบราคา (ความยืดหยุ่นของวันเดินทาง)
                    </label>
                    <div
                      role="radiogroup"
                      aria-label="Date Flexibility"
                      className="ta-admin-fb-4col"
                    >
                      {(
                        [
                          { val: 0 as SmartPlusDays, label: "วันเป๊ะๆ" },
                          { val: 1 as SmartPlusDays, label: "+1 วัน" },
                          { val: 2 as SmartPlusDays, label: "+2 วัน" },
                          { val: 3 as SmartPlusDays, label: "+3 วัน" },
                        ]
                      ).map((opt) => {
                        const active = overridePlusDays === opt.val;
                        return (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => setOverridePlusDays(opt.val)}
                            style={{
                              padding: "7px 6px",
                              borderRadius: 8,
                              fontSize: "0.76rem",
                              fontWeight: 800,
                              cursor: "pointer",
                              border: active ? "1.5px solid #0A192F" : "1px solid #CBD5E1",
                              background: active ? "#0A192F" : "#FFFFFF",
                              color: active ? "#36CE66" : "#334155",
                              transition: "all 0.15s ease",
                            }}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </details>

              {/* Live Pre-Scan Understanding Summary Box (Mint/Gray Panel) */}
              <div
                className="ta-ed-summary-panel"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  fontSize: "0.79rem",
                  color: "#0F172A",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                  <span className="ta-ed-inline" style={{ fontWeight: 800, color: "#0A192F" }}>
                    <AdminIcon name="sparkles" size={14} />
                    <span>สรุปโจทย์ที่ระบบเข้าใจก่อนสแกน</span>
                  </span>
                  <span
                    className="ta-ed-inline"
                    style={{
                      fontSize: "0.7rem",
                      fontWeight: 800,
                      padding: "2px 8px",
                      borderRadius: 999,
                      background: liveParsedPreview.tripType === "One-way" ? "#FEF3C7" : "#ECFDF5",
                      color: liveParsedPreview.tripType === "One-way" ? "#92400E" : "#065F46",
                      border:
                        liveParsedPreview.tripType === "One-way"
                          ? "1px solid #FDE68A"
                          : "1px solid #A7F3D0",
                    }}
                  >
                    <AdminIcon name={liveParsedPreview.tripType === "One-way" ? "plane" : "refresh"} size={11} />
                    <span>
                      {liveParsedPreview.tripType === "One-way" ? "ขาไปขาเดียว (One-way)" : "ไป-กลับ (Round-trip)"}
                    </span>
                  </span>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                  <div className="ta-ed-inline" style={{ flexWrap: "wrap" }}>
                    <span style={{ color: "#0369A1", fontWeight: 800 }}>ขาไป:</span>
                    <strong>
                      {formatPlaceLabelWithCode(liveParsedPreview.originLabelTh, liveParsedPreview.origin)}
                    </strong>
                    <AdminIcon name="arrow_right" size={12} />
                    <strong>
                      {formatPlaceLabelWithCode(liveParsedPreview.destLabelTh, liveParsedPreview.dest)}
                    </strong>
                    <span style={{ color: "#334155", fontWeight: 700 }}>
                      · วันที่ {liveParsedPreview.depDateTh}
                      {liveParsedPreview.altDepDateTh ? ` (หรือ ${liveParsedPreview.altDepDateTh})` : ""}
                    </span>
                  </div>

                  {liveParsedPreview.tripType === "Round-trip" && liveParsedPreview.retDateTh && (
                    <div className="ta-ed-inline" style={{ flexWrap: "wrap" }}>
                      <span style={{ color: "#047857", fontWeight: 800 }}>ขากลับ:</span>
                      <strong>
                        {formatPlaceLabelWithCode(liveParsedPreview.destLabelTh, liveParsedPreview.dest)}
                      </strong>
                      <AdminIcon name="arrow_right" size={12} />
                      <strong>
                        {formatPlaceLabelWithCode(liveParsedPreview.originLabelTh, liveParsedPreview.origin)}
                      </strong>
                      <span style={{ color: "#334155", fontWeight: 700 }}>
                        · วันที่ {liveParsedPreview.retDateTh}
                      </span>
                    </div>
                  )}

                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 2 }}>
                    <span className="ta-ed-inline" style={{ color: "#475569", fontWeight: 700 }}>
                      <AdminIcon name="sliders" size={12} />
                      <span>
                        โหมดสแกน: <strong style={{ color: "#0A192F" }}>{liveParsedPreview.plusDays === 0 ? "วันเป๊ะๆ" : `+${liveParsedPreview.plusDays} วัน`}</strong> ·{" "}
                        <strong>{liveParsedPreview.adults} ท่าน</strong>
                      </span>
                    </span>
                    {liveParsedPreview.suggestedPlusDays && liveParsedPreview.plusDays < liveParsedPreview.suggestedPlusDays && (
                      <button
                        type="button"
                        onClick={() => setOverridePlusDays(liveParsedPreview.suggestedPlusDays!)}
                        className="ta-ed-inline"
                        style={{
                          background: "#FEF3C7",
                          color: "#92400E",
                          border: "1px solid #FDE68A",
                          borderRadius: 999,
                          padding: "2px 9px",
                          fontSize: "0.71rem",
                          fontWeight: 800,
                          cursor: "pointer",
                        }}
                      >
                        <AdminIcon name="lightbulb" size={12} />
                        <span>คนถามเปิดกว้าง (+{liveParsedPreview.suggestedPlusDays} วัน) คลิกสลับ</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={scanningCopilot}
                className="ta-ed-btn ta-ed-btn-primary"
                style={{
                  height: 44,
                  fontSize: "0.92rem",
                  fontWeight: 800,
                }}
              >
                <AdminIcon name={scanningCopilot ? "clock" : "search"} size={16} />
                <span>
                  {scanningCopilot
                    ? `กำลังสแกนตั๋ว ${liveParsedPreview.origin} → ${liveParsedPreview.dest}...`
                    : `สแกนตั๋ว (${liveParsedPreview.plusDays === 0 ? "วันเป๊ะๆ" : `+${liveParsedPreview.plusDays} วัน`}) & สร้างการ์ดคำตอบ`}
                </span>
              </button>
            </form>

            {/* Collapsed-by-Default Accordion: Quick guide for Facebook Group Search */}
            <div className="ta-ed-collapse-box">
              <button
                type="button"
                className="ta-ed-collapse-btn"
                onClick={() => setShowGroupTips((v) => !v)}
                aria-expanded={showGroupTips}
              >
                <span className="ta-ed-inline">
                  <AdminIcon name="lightbulb" size={15} />
                  <span>วิธีหาโพสต์คำถามใน Facebook Group ให้เจอเร็วที่สุด</span>
                </span>
                <AdminIcon name={showGroupTips ? "chevron_down" : "chevron_right"} size={15} />
              </button>
              {showGroupTips && (
                <div className="ta-ed-collapse-body">
                  <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 10 }}>
                    <span>
                      1. กดปุ่มค้นหาในกลุ่มตั๋วเครื่องบินด้วยคีย์เวิร์ดด้านล่าง (กรองเฉพาะโพสต์ล่าสุด):
                    </span>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {[
                        {
                          label: "ค้นหากลุ่ม 'ตั๋วเครื่องบินราคาถูก'",
                          url: "https://www.facebook.com/search/posts/?q=%E0%B8%AB%E0%B8%B2%E0%B8%95%E0%B8%B1%E0%B9%8B%E0%B8%A7%E0%B9%80%E0%B8%84%E0%B8%A3%E0%B8%B7%E0%B9%88%E0%B8%AD%E0%B8%87%E0%B8%9A%E0%B8%B4%E0%B8%99%E0%B9%84%E0%B8%9B",
                        },
                        {
                          label: "โพสต์ถาม 'หาตั๋วไปญี่ปุ่น'",
                          url: "https://www.facebook.com/search/posts/?q=%E0%B8%AB%E0%B8%B2%E0%B8%95%E0%B8%B1%E0%B9%8B%E0%B8%A7%E0%B9%84%E0%B8%9B%E0%B8%8D%E0%B8%B5%E0%B9%88%E0%B8%9B%E0%B8%B8%E0%B9%88%E0%B8%99",
                        },
                        {
                          label: "โพสต์ถาม 'หาตั๋วไปฮ่องกง'",
                          url: "https://www.facebook.com/search/posts/?q=%E0%B8%AB%E0%B8%B2%E0%B8%95%E0%B8%B1%E0%B9%8B%E0%B8%A7%E0%B9%84%E0%B8%9B%E0%B8%AE%E0%B9%88%E0%B8%AD%E0%B8%87%E0%B8%81%E0%B8%87",
                        },
                      ].map((lk) => (
                        <a
                          key={lk.label}
                          href={lk.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ta-ed-inline"
                          style={{
                            background: "#FFFFFF",
                            border: "1px solid #D1D5DB",
                            color: "#0A192F",
                            padding: "4px 9px",
                            borderRadius: 999,
                            fontWeight: 700,
                            fontSize: "0.73rem",
                            textDecoration: "none",
                          }}
                        >
                          <AdminIcon name="search" size={12} />
                          <span>{lk.label}</span>
                          <AdminIcon name="external_link" size={11} />
                        </a>
                      ))}
                    </div>
                    <span>
                      2. หรือติดตั้ง <strong>Chrome Extension: FareTarget Group Copilot</strong> (อยู่ในโฟลเดอร์{" "}
                      <code>automation/chrome-fb-group-copilot</code>) เพื่อกดปุ่มสแกนใต้โพสต์ใน Facebook ได้ทันที
                    </span>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* RIGHT: Generated PNG Card + 3 Reply Options */}
          <section
            style={{
              background: "#FFFFFF",
              border: "1px solid #E5E7EB",
              borderRadius: 12,
              padding: 20,
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            {!copilotData ? (
              <div style={{ textAlign: "center", padding: "48px 20px", color: "#64748B" }}>
                <div style={{ display: "inline-flex", padding: 12, borderRadius: 12, background: "#ECFDF5", border: "1px solid #A7F3D0", color: "#0A192F", marginBottom: 10 }}>
                  <AdminIcon name="plane" size={24} />
                </div>
                <div style={{ fontWeight: 800, fontSize: "1.02rem", color: "#0A192F", marginBottom: 6 }}>
                  พร้อมสแกนคำถามจากกลุ่ม Facebook
                </div>
                <p style={{ fontSize: "0.84rem", maxWidth: 460, margin: "0 auto" }}>
                  กดปุ่ม <strong>&ldquo;สแกนตั๋ว &amp; สร้างการ์ดคำตอบ&rdquo;</strong> ทางซ้ายมือ เพื่อสร้างรูปการ์ดตั๋ว PNG พร้อมข้อความตอบกลับอัตโนมัติ
                </p>
              </div>
            ) : (
              <>
                {/* Parsed Question Summary Bar */}
                <div
                  style={{
                    background: "#F8FAFC",
                    border: "1px solid #CBD5E1",
                    borderRadius: 12,
                    padding: "10px 14px",
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                  }}
                >
                  <div>
                    <span style={{ fontSize: "0.74rem", fontWeight: 800, color: "#0284C7", marginRight: 8 }}>
                      โจทย์ที่ระบบแกะได้:
                    </span>
                    <strong style={{ fontSize: "0.88rem", color: "#0A192F" }}>
                      {copilotData.parsed.notes}
                    </strong>
                  </div>
                  <span
                    style={{
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      background: "#E0F2FE",
                      color: "#0369A1",
                      padding: "3px 9px",
                      borderRadius: 999,
                    }}
                  >
                    Data: {copilotData.provider === "travelpayouts" ? "Travelpayouts Live Cache" : "FareTarget Benchmark"}
                  </span>
                </div>

                {/* Card Variant Selector & Live PNG Preview */}
                {activeCard && (
                  <div
                    style={{
                      background: "#0A192F",
                      borderRadius: 16,
                      padding: 16,
                      color: "#FFFFFF",
                      display: "flex",
                      flexDirection: "column",
                      gap: 12,
                    }}
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                      <div className="ta-ed-inline" style={{ fontWeight: 800, fontSize: "0.92rem", color: "#86EFAC" }}>
                        <AdminIcon name="image" size={16} />
                        <span>รูปการ์ดตั๋ว PNG สำหรับวางในช่องคอมเมนต์ Facebook</span>
                      </div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {copilotData.parsed.tripType === "Round-trip" && copilotData.bestOneWayOutDeal && (
                          <button
                            type="button"
                            onClick={() => setSelectedCardMode("oneway")}
                            style={{
                              padding: "5px 11px",
                              borderRadius: 999,
                              fontSize: "0.74rem",
                              fontWeight: 800,
                              cursor: "pointer",
                              border: selectedCardMode === "oneway" ? "1.5px solid #36CE66" : "1px solid rgba(255,255,255,0.25)",
                              background: selectedCardMode === "oneway" ? "#36CE66" : "transparent",
                              color: selectedCardMode === "oneway" ? "#062814" : "#E2E8F0",
                            }}
                          >
                            การ์ดขาไปถูกสุด ({copilotData.bestOneWayOutDeal.depDateTh})
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedCardMode("roundtrip")}
                          style={{
                            padding: "5px 11px",
                            borderRadius: 999,
                            fontSize: "0.74rem",
                            fontWeight: 800,
                            cursor: "pointer",
                            border: selectedCardMode === "roundtrip" ? "1.5px solid #36CE66" : "1px solid rgba(255,255,255,0.25)",
                            background: selectedCardMode === "roundtrip" ? "#36CE66" : "transparent",
                            color: selectedCardMode === "roundtrip" ? "#062814" : "#E2E8F0",
                          }}
                        >
                          {copilotData.parsed.tripType === "One-way"
                            ? `การ์ดขาไปขาเดียวถูกสุด (${copilotData.bestOverallDeal.depDateTh})`
                            : `การ์ดไป-กลับถูกสุด (${copilotData.bestOverallDeal.depDateTh})`}
                        </button>
                        {copilotData.exactDateDeal && copilotData.parsed.plusDays > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedCardMode("exact")}
                            style={{
                              padding: "5px 11px",
                              borderRadius: 999,
                              fontSize: "0.74rem",
                              fontWeight: 800,
                              cursor: "pointer",
                              border: selectedCardMode === "exact" ? "1.5px solid #36CE66" : "1px solid rgba(255,255,255,0.25)",
                              background: selectedCardMode === "exact" ? "#36CE66" : "transparent",
                              color: selectedCardMode === "exact" ? "#062814" : "#E2E8F0",
                            }}
                          >
                            การ์ดตรงวันที่คนถาม ({copilotData.exactDateDeal.depDateTh})
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Preview Image (uses ultra-fast SVG so switching cards NEVER fails or breaks!) */}
                    <div style={{ borderRadius: 12, overflow: "hidden", border: "1px solid rgba(255,255,255,0.18)", background: "#0F172A" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        key={activeCard.ogSvgUrl || activeCard.ogPngUrl}
                        src={activeCard.ogSvgUrl || activeCard.ogPngUrl}
                        alt={`${activeCard.origin} to ${activeCard.destIata}`}
                        style={{ width: "100%", height: "auto", display: "block" }}
                      />
                    </div>

                    {/* Action Buttons for Image */}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                      <button
                        type="button"
                        disabled={copyingImage}
                        onClick={() => void handleCopyImageToClipboard(activeCard.ogSvgUrl || activeCard.ogPngUrl)}
                        className="ta-ed-inline"
                        style={{
                          flex: "1 1 240px",
                          justifyContent: "center",
                          background: "#36CE66",
                          color: "#0A192F",
                          border: "none",
                          borderRadius: 10,
                          padding: "11px 16px",
                          fontWeight: 800,
                          fontSize: "0.86rem",
                          cursor: copyingImage ? "wait" : "pointer",
                        }}
                      >
                        <AdminIcon name="copy" size={15} />
                        <span>
                          {copyingImage
                            ? "กำลังสร้างรูป PNG..."
                            : "คัดลอกรูปการ์ด PNG (แล้วกด Ctrl+V ในคอมเมนต์ Facebook ได้เลย)"}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={copyingImage}
                        onClick={() =>
                          void handleDownloadPngCard(
                            activeCard.ogSvgUrl || activeCard.ogPngUrl,
                            `faretarget-${activeCard.origin}-${activeCard.destIata}-${activeCard.depDate}.png`
                          )
                        }
                        className="ta-ed-inline"
                        style={{
                          background: "rgba(255,255,255,0.12)",
                          color: "#FFFFFF",
                          border: "1px solid rgba(255,255,255,0.28)",
                          borderRadius: 10,
                          padding: "11px 14px",
                          fontWeight: 700,
                          fontSize: "0.82rem",
                          cursor: copyingImage ? "wait" : "pointer",
                        }}
                      >
                        <AdminIcon name="upload" size={14} />
                        <span>ดาวน์โหลด PNG</span>
                      </button>
                      <a
                        href={activeCard.shareDealUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ta-ed-inline"
                        style={{
                          background: "rgba(255,255,255,0.12)",
                          color: "#86EFAC",
                          border: "1px solid rgba(54,206,102,0.45)",
                          borderRadius: 10,
                          padding: "11px 14px",
                          fontWeight: 700,
                          fontSize: "0.82rem",
                          textDecoration: "none",
                        }}
                      >
                        <AdminIcon name="link" size={14} />
                        <span>เปิดหน้าดีล /d/{activeCard.shareCode}</span>
                        <AdminIcon name="external_link" size={12} />
                      </a>
                    </div>
                  </div>
                )}

                {/* 3 Reply Text Styles */}
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div className="ta-ed-inline" style={{ fontWeight: 800, fontSize: "0.94rem", color: "#0A192F" }}>
                    <AdminIcon name="message_square" size={16} />
                    <span>เลือกข้อความตอบกลับ (กด Copy ไปวางคู่กับรูปการ์ดด้านบนได้เลย)</span>
                  </div>
                  {copilotData.replyOptions.map((opt) => (
                    <div
                      key={opt.id}
                      style={{
                        border: "1px solid #CBD5E1",
                        borderRadius: 12,
                        padding: 12,
                        background: opt.id === "concise" ? "#F0FDF4" : "#F8FAFC",
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <div>
                          <div style={{ fontWeight: 800, fontSize: "0.84rem", color: "#0A192F" }}>
                            {opt.label}
                          </div>
                          <div style={{ fontSize: "0.74rem", color: "#64748B" }}>{opt.description}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopyText(opt.replyText, opt.label)}
                          className="ta-ed-btn ta-ed-btn-navy"
                        >
                          <AdminIcon name="copy" size={14} />
                          <span>คัดลอกคำตอบนี้</span>
                        </button>
                      </div>
                      <pre
                        style={{
                          margin: 0,
                          padding: "10px 12px",
                          background: "#FFFFFF",
                          borderRadius: 8,
                          border: "1px solid #E2E8F0",
                          whiteSpace: "pre-wrap",
                          fontFamily: "inherit",
                          fontSize: "0.84rem",
                          color: "#1E293B",
                          lineHeight: 1.55,
                        }}
                      >
                        {opt.replyText}
                      </pre>
                    </div>
                  ))}
                </div>

                {/* ±3 Days Comparison Matrix */}
                {copilotData.topAlternatives.length > 1 && (
                  <div>
                    <div className="ta-ed-inline" style={{ fontWeight: 800, fontSize: "0.86rem", color: "#0A192F", marginBottom: 8 }}>
                      <AdminIcon name="bar_chart" size={15} />
                      <span>ตารางเทียบราคาในระยะ ±3 วัน (คลิกเลือกวันอื่นเพื่อเปลี่ยนรูปการ์ดได้)</span>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 8 }}>
                      {copilotData.topAlternatives.map((alt) => (
                        <div
                          key={`${alt.shareCode}-${alt.depDate}`}
                          style={{
                            border: alt.isExactRequestedDate ? "1.5px solid #0284C7" : "1px solid #E5E7EB",
                            borderRadius: 10,
                            padding: 10,
                            background: "#FFFFFF",
                            fontSize: "0.78rem",
                            display: "flex",
                            flexDirection: "column",
                            gap: 4,
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800 }}>
                            <span className="ta-ed-inline">
                              <span>{alt.origin}</span>
                              <AdminIcon name="arrow_right" size={12} />
                              <span>{alt.destIata}</span>
                            </span>
                            <span style={{ color: "#16A34A" }}>
                              {alt.pricePerAdultThb.toLocaleString("en-US")} บาท
                            </span>
                          </div>
                          <div className="ta-ed-inline" style={{ color: "#334155", fontWeight: 600 }}>
                            <AdminIcon name="calendar" size={12} />
                            <span>
                              {alt.depDateTh}
                              {alt.retDateTh ? ` - ${alt.retDateTh}` : ""}
                            </span>
                          </div>
                          <div className="ta-ed-inline" style={{ color: "#64748B", fontSize: "0.73rem" }}>
                            <AdminIcon name="plane" size={12} />
                            <span>{alt.airline} ({alt.stopsLabel})</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCopyImageToClipboard(alt.ogSvgUrl || alt.ogPngUrl)}
                            className="ta-ed-inline"
                            style={{
                              marginTop: 4,
                              justifyContent: "center",
                              background: "#F8FAFC",
                              border: "1px solid #E5E7EB",
                              borderRadius: 6,
                              padding: "4px 8px",
                              fontSize: "0.72rem",
                              fontWeight: 700,
                              color: "#0A192F",
                              cursor: "pointer",
                            }}
                          >
                            <AdminIcon name="copy" size={12} />
                            <span>คัดลอกการ์ดวันนี้</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      ) : subTab === "page_autopost" ? (
        /* SUB-TAB 2: FACEBOOK PAGE CONTENT PILLARS & AUTO-POST */
        <div className="ta-admin-fb-grid">
          <section
            style={{
              background: "#FFFFFF",
              border: "1px solid #E5E7EB",
              borderRadius: 12,
              padding: 18,
              display: "flex",
              flexDirection: "column",
              gap: 14,
            }}
          >
            <div>
              <div style={{ fontWeight: 800, fontSize: "1rem", color: "#0A192F", marginBottom: 4 }}>
                เลือก Content Pillar & เส้นทางประจำวัน
              </div>
              <p style={{ fontSize: "0.8rem", color: "#475569", margin: 0, lineHeight: 1.5 }}>
                ระบบจะสแกนราคาตั๋วจริง เจนรูปการ์ด PNG เขียนแคปชันโดยไม่ใส่ลิงก์ในโพสต์หลัก และเตรียมข้อความลิงก์สำหรับวางในคอมเมนต์แรกให้อัตโนมัติ
              </p>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {CONTENT_PILLARS.map((p) => {
                const active = selectedPillar === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPillar(p.id)}
                    style={{
                      textAlign: "left",
                      padding: 12,
                      borderRadius: 12,
                      border: active ? "2px solid #0A192F" : "1px solid #CBD5E1",
                      background: active ? "#F0F9FF" : "#FFFFFF",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                      <strong style={{ fontSize: "0.86rem", color: "#0A192F" }}>{p.title}</strong>
                      <span
                        style={{
                          fontSize: "0.68rem",
                          fontWeight: 800,
                          background: "#DCFCE7",
                          color: "#166534",
                          padding: "2px 8px",
                          borderRadius: 999,
                        }}
                      >
                        {p.badge}
                      </span>
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "#475569", lineHeight: 1.45 }}>{p.desc}</div>
                  </button>
                );
              })}
            </div>

            <div>
              <label style={{ display: "block", fontSize: "0.78rem", fontWeight: 800, color: "#0A192F", marginBottom: 6 }}>
                เลือกเส้นทางยอดฮิตที่จะสแกนวันนี้:
              </label>
              <select
                value={selectedRouteSlug}
                onChange={(e) => setSelectedRouteSlug(e.target.value)}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 10,
                  border: "1.5px solid #CBD5E1",
                  fontSize: "0.86rem",
                  fontWeight: 700,
                  color: "#0A192F",
                }}
              >
                {SEO_ROUTE_GUIDES.map((g) => (
                  <option key={g.slug} value={g.slug}>
                    {g.titleTh} (ค่าเฉลี่ยไป-กลับ ~{g.avgRoundTripThb.toLocaleString("en-US")} ฿)
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={generatingDraft}
              onClick={() => void handleGeneratePageDraft(false)}
              className="ta-ed-btn ta-ed-btn-primary"
              style={{ height: 44, fontSize: "0.92rem", fontWeight: 800 }}
            >
              <AdminIcon name={generatingDraft ? "clock" : "sparkles"} size={16} />
              <span>
                {generatingDraft
                  ? "กำลังสแกนราคาตั๋ว & เขียนโพสต์ Facebook..."
                  : "สแกนตั๋ว & สร้างโพสต์ Facebook ประจำวัน"}
              </span>
            </button>

            <div
              style={{
                background: fbGraphConfigured ? "#ECFDF5" : "#FFFBEB",
                border: fbGraphConfigured ? "1px solid #A7F3D0" : "1px solid #FDE68A",
                borderRadius: 10,
                padding: 12,
                fontSize: "0.76rem",
                color: fbGraphConfigured ? "#065F46" : "#92400E",
                lineHeight: 1.5,
              }}
            >
              <strong className="ta-ed-inline">
                <AdminIcon name={fbGraphConfigured ? "check_circle" : "zap"} size={14} />
                <span>
                  สถานะ Facebook Graph API:{" "}
                  {fbGraphConfigured ? "เชื่อมต่อ Page Token แล้ว" : "โหมด Copy & Paste / รอผูก Page Token"}
                </span>
              </strong>
              <div style={{ marginTop: 4 }}>
                {fbGraphConfigured
                  ? "คุณสามารถกดปุ่ม 'โพสต์ลงเพจ FareTarget ทันที' เพื่อให้ระบบอัปโหลดรูปและวางคอมเมนต์แรกอัตโนมัติ"
                  : "เมื่อสร้างเพจ FareTarget เสร็จแล้ว สามารถนำ FB_PAGE_ID และ FB_PAGE_ACCESS_TOKEN มาใส่ใน .env.local เพื่อให้บอทโพสต์เองตามเวลา Cron ได้เลย (ระหว่างนี้กด Copy รูปและแคปชันไปโพสต์ได้ทันที)"}
              </div>
            </div>
          </section>

          {/* RIGHT: Active Facebook Post Draft Preview */}
          <section
            style={{
              background: "#FFFFFF",
              border: "1px solid #E5E7EB",
              borderRadius: 12,
              padding: 20,
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            {!activeDraft ? (
              <div style={{ textAlign: "center", padding: "48px 20px", color: "#64748B" }}>
                กดปุ่ม <strong>&ldquo;สแกนตั๋ว &amp; สร้างโพสต์ Facebook ประจำวัน&rdquo;</strong> ทางซ้ายมือเพื่อสร้างโพสต์แรก
              </div>
            ) : (
              <>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                  <div>
                    <span
                      style={{
                        fontSize: "0.72rem",
                        fontWeight: 800,
                        background: "#EEF2FF",
                        color: "#4338CA",
                        padding: "3px 9px",
                        borderRadius: 999,
                        marginRight: 8,
                      }}
                    >
                      PILLAR: {activeDraft.pillar.toUpperCase()}
                    </span>
                    <strong style={{ fontSize: "0.95rem", color: "#0A192F" }}>{activeDraft.title}</strong>
                  </div>
                  <button
                    type="button"
                    disabled={publishingFb}
                    onClick={() => void handlePublishActiveDraftToFacebook()}
                    className="ta-ed-btn"
                    style={{
                      background: "#1877F2",
                      color: "#FFFFFF",
                      height: 38,
                      fontWeight: 800,
                      fontSize: "0.84rem",
                    }}
                  >
                    <AdminIcon name="send" size={15} />
                    <span>{publishingFb ? "กำลังโพสต์..." : "โพสต์ขึ้นเพจ FareTarget (+ คอมเมนต์แรก)"}</span>
                  </button>
                </div>

                {lastPublishResult && (
                  <div
                    className="ta-ed-inline"
                    style={{
                      padding: "10px 14px",
                      borderRadius: 10,
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      background: lastPublishResult.published ? "#ECFDF5" : "#FEF2F2",
                      color: lastPublishResult.published ? "#065F46" : "#B91C1C",
                      border: lastPublishResult.published ? "1px solid #A7F3D0" : "1px solid #FECACA",
                    }}
                  >
                    <AdminIcon name={lastPublishResult.published ? "check_circle" : "alert_triangle"} size={15} />
                    {lastPublishResult.published ? (
                      <span className="ta-ed-inline" style={{ flexWrap: "wrap" }}>
                        <span>โพสต์สำเร็จ Post ID: {lastPublishResult.postId}</span>
                        {lastPublishResult.permalinkUrl && (
                          <a href={lastPublishResult.permalinkUrl} target="_blank" rel="noopener noreferrer" className="ta-ed-inline">
                            <span>เปิดดูโพสต์บน Facebook</span>
                            <AdminIcon name="external_link" size={12} />
                          </a>
                        )}
                      </span>
                    ) : (
                      <span>{lastPublishResult.error}</span>
                    )}
                  </div>
                )}

                {/* Image Card Preview */}
                <div style={{ background: "#0A192F", borderRadius: 12, padding: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <span className="ta-ed-inline" style={{ color: "#86EFAC", fontWeight: 800, fontSize: "0.84rem" }}>
                      <AdminIcon name="image" size={15} />
                      <span>1. รูปภาพประจำโพสต์ (1200×630 PNG)</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyImageToClipboard(activeDraft.image_url)}
                      className="ta-ed-btn ta-ed-btn-primary"
                    >
                      <AdminIcon name="copy" size={14} />
                      <span>คัดลอกรูปการ์ด PNG</span>
                    </button>
                  </div>
                  <div style={{ borderRadius: 10, overflow: "hidden", border: "1px solid rgba(255,255,255,0.2)" }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeDraft.image_url}
                      alt={activeDraft.title}
                      style={{ width: "100%", height: "auto", display: "block" }}
                    />
                  </div>
                </div>

                {/* Main Post Caption (No external links to protect FB organic reach) */}
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                    <label style={{ fontWeight: 800, fontSize: "0.86rem", color: "#0A192F" }}>
                      2. แคปชันโพสต์หลัก (ไม่ใส่ลิงก์ในแคปชันเพื่อไม่ให้ Facebook ลดการมองเห็น)
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleCopyText(activeDraft.caption_text, "แคปชันโพสต์หลัก")}
                      className="ta-ed-btn ta-ed-btn-navy"
                    >
                      <AdminIcon name="copy" size={14} />
                      <span>คัดลอกแคปชัน</span>
                    </button>
                  </div>
                  <textarea
                    rows={9}
                    value={activeDraft.caption_text}
                    onChange={(e) =>
                      setActiveDraft((prev) => (prev ? { ...prev, caption_text: e.target.value } : prev))
                    }
                    style={{
                      width: "100%",
                      borderRadius: 10,
                      border: "1px solid #CBD5E1",
                      padding: 12,
                      fontSize: "0.85rem",
                      fontFamily: "inherit",
                      lineHeight: 1.55,
                    }}
                  />
                </div>

                {/* First Comment Text (Contains Deep Links & LINE OA) */}
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                    <label style={{ fontWeight: 800, fontSize: "0.86rem", color: "#047857" }}>
                      3. ข้อความสำหรับวางใน &ldquo;คอมเมนต์แรก (First Comment)&rdquo;
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleCopyText(activeDraft.first_comment_text, "ข้อความคอมเมนต์แรก")}
                      className="ta-ed-btn ta-ed-btn-primary"
                    >
                      <AdminIcon name="copy" size={14} />
                      <span>คัดลอกคอมเมนต์แรก</span>
                    </button>
                  </div>
                  <textarea
                    rows={6}
                    value={activeDraft.first_comment_text}
                    onChange={(e) =>
                      setActiveDraft((prev) => (prev ? { ...prev, first_comment_text: e.target.value } : prev))
                    }
                    style={{
                      width: "100%",
                      borderRadius: 10,
                      border: "1px solid #A7F3D0",
                      background: "#F0FDF4",
                      padding: 12,
                      fontSize: "0.84rem",
                      fontFamily: "inherit",
                      lineHeight: 1.55,
                    }}
                  />
                </div>
              </>
            )}
          </section>
        </div>
      ) : (
        /* SUB-TAB 3: DYNAMIC SCHEDULE MANAGER */
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Status & Clock Bar */}
          <div
            style={{
              background: "#FFFFFF",
              border: "1px solid #E5E7EB",
              borderRadius: 12,
              padding: "14px 18px",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
              <span
                className="ta-ed-inline"
                style={{
                  background: "#EFF6FF",
                  color: "#1D4ED8",
                  border: "1px solid #BFDBFE",
                  borderRadius: 999,
                  padding: "4px 12px",
                  fontSize: "0.78rem",
                  fontWeight: 800,
                }}
              >
                <AdminIcon name="clock" size={13} />
                <span>
                  TH เวลาไทยปัจจุบัน: {bangkokClock ? `${bangkokClock.dateIso} · ${bangkokClock.hhmm} น.` : "กำลังโหลด..."}
                </span>
              </span>
              <span
                className="ta-ed-inline"
                style={{
                  background: fbGraphConfigured ? "#ECFDF5" : "#FEF2F2",
                  color: fbGraphConfigured ? "#047857" : "#B91C1C",
                  border: fbGraphConfigured ? "1px solid #A7F3D0" : "1px solid #FECACA",
                  borderRadius: 999,
                  padding: "4px 12px",
                  fontSize: "0.78rem",
                  fontWeight: 800,
                }}
              >
                <AdminIcon name={fbGraphConfigured ? "check_circle" : "alert_triangle"} size={13} />
                <span>
                  {fbGraphConfigured ? "เชื่อมต่อเพจ Facebook พร้อมโพสต์อัตโนมัติ" : "ยังไม่ได้ตั้งค่า FB_PAGE_ACCESS_TOKEN"}
                </span>
              </span>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                disabled={savingSchedule}
                onClick={() => void handleAddPreset4Daily()}
                className="ta-ed-btn ta-ed-btn-outline"
              >
                <AdminIcon name="zap" size={14} />
                <span>เพิ่มสูตร 4 รอบ/วัน (09:00, 12:30, 17:30, 20:30)</span>
              </button>
              <button
                type="button"
                disabled={runningTickId !== null}
                onClick={() => void handleRunScheduleTick()}
                className="ta-ed-btn ta-ed-btn-navy"
              >
                <AdminIcon name={runningTickId === "__all__" ? "clock" : "refresh"} size={14} />
                <span>{runningTickId === "__all__" ? "กำลังเช็กและรัน..." : "เช็กและรันรอบที่ถึงเวลาตอนนี้"}</span>
              </button>
            </div>
          </div>

          {scheduleTableMissing && (
            <div
              className="ta-ed-inline"
              style={{
                background: "#FFFBEB",
                border: "1px solid #FDE68A",
                borderRadius: 10,
                padding: 14,
                color: "#92400E",
                fontSize: "0.84rem",
                lineHeight: 1.55,
              }}
            >
              <AdminIcon name="alert_triangle" size={16} />
              <span>
                <strong>ยังไม่ได้สร้างตาราง <code>social_schedule_rules</code> ใน Supabase:</strong>{" "}
                กรุณานำไฟล์ <code>supabase/migrations/008_social_schedule_rules.sql</code> ไปรันใน Supabase SQL Editor เพื่อให้ตารางเวลาถูกบันทึกถาวร (ขณะนี้ระบบเก็บชั่วคราวในหน่วยความจำ)
              </span>
            </div>
          )}

          <div className="ta-admin-fb-grid">
            {/* LEFT: Add Schedule Rule Form */}
            <section
              style={{
                background: "#FFFFFF",
                border: "1px solid #E5E7EB",
                borderRadius: 12,
                padding: 18,
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div>
                <div className="ta-ed-inline" style={{ fontWeight: 800, fontSize: "1rem", color: "#0A192F" }}>
                  <AdminIcon name="plus" size={16} />
                  <span>เพิ่มรอบเวลาโพสต์อัตโนมัติ</span>
                </div>
                <p style={{ fontSize: "0.78rem", color: "#64748B", margin: "4px 0 0", lineHeight: 1.45 }}>
                  กำหนดวันและเวลาไทย (เช่น วันจันทร์ 15:00 น. วันอังคาร 16:00 น.) ระบบจะสแกนราคาสดและโพสต์ลงเพจให้ตรงรอบ
                </p>
              </div>

              <form onSubmit={(e) => void handleSaveScheduleRule(e)} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div>
                  <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "#334155", display: "block", marginBottom: 4 }}>
                    ชื่อรอบ (ไม่บังคับ)
                  </label>
                  <input
                    type="text"
                    value={newRuleLabel}
                    onChange={(e) => setNewRuleLabel(e.target.value)}
                    placeholder="เช่น รอบบ่ายวันจันทร์ • ตั๋วถูกประจำวัน"
                    style={{ width: "100%", borderRadius: 10, border: "1px solid #CBD5E1", padding: "9px 12px", fontSize: "0.85rem" }}
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 120px", gap: 10 }}>
                  <div>
                    <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "#334155", display: "block", marginBottom: 4 }}>
                      วันในสัปดาห์
                    </label>
                    <select
                      value={newRuleDay}
                      onChange={(e) => setNewRuleDay(Number(e.target.value))}
                      style={{ width: "100%", borderRadius: 10, border: "1px solid #CBD5E1", padding: "9px 10px", fontSize: "0.85rem", fontWeight: 600 }}
                    >
                      {DAY_OF_WEEK_OPTIONS.map((d) => (
                        <option key={d.value} value={d.value}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "#334155", display: "block", marginBottom: 4 }}>
                      เวลาไทย (น.)
                    </label>
                    <input
                      type="time"
                      value={newRuleTime}
                      onChange={(e) => setNewRuleTime(e.target.value)}
                      required
                      style={{ width: "100%", borderRadius: 10, border: "1px solid #CBD5E1", padding: "8px 10px", fontSize: "0.88rem", fontWeight: 700 }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "#334155", display: "block", marginBottom: 4 }}>
                    รูปแบบคอนเทนต์ (Content Pillar)
                  </label>
                  <select
                    value={newRulePillar}
                    onChange={(e) =>
                      setNewRulePillar(
                        e.target.value as
                          | "daily_deal"
                          | "split_hack"
                          | "airport_compare"
                          | "long_haul_deal"
                          | "weekend_escape"
                      )
                    }
                    style={{ width: "100%", borderRadius: 10, border: "1px solid #CBD5E1", padding: "9px 10px", fontSize: "0.85rem", fontWeight: 600 }}
                  >
                    <option value="daily_deal">1. ตั๋วถูกประจำวัน (Daily Fare Alert)</option>
                    <option value="split_hack">2. ทริคเทียบจองรวม vs ซื้อแยกขา (Split-Ticket)</option>
                    <option value="airport_compare">3. เรดาร์เทียบหลายสนามบิน (Multi-Airport)</option>
                    <option value="long_haul_deal">4. ดีลบินไกล ยุโรป/อเมริกา (Long-Haul Deal)</option>
                    <option value="weekend_escape">5. ทริปสั้นบินใกล้ (Weekend Escape)</option>
                  </select>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 110px", gap: 10 }}>
                  <div>
                    <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "#334155", display: "block", marginBottom: 4 }}>
                      เส้นทางปลายทาง
                    </label>
                    <select
                      value={newRuleDest}
                      onChange={(e) => setNewRuleDest(e.target.value)}
                      style={{ width: "100%", borderRadius: 10, border: "1px solid #CBD5E1", padding: "9px 10px", fontSize: "0.84rem" }}
                    >
                      <option value="">อัตโนมัติ (สุ่มเมืองยอดนิยมไม่ซ้ำ)</option>
                      {SEO_ROUTE_GUIDES.map((g) => (
                        <option key={g.slug} value={g.destCode}>
                          {g.titleTh.replace("ตั๋วเครื่องบิน ", "")} ({g.destCode})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: "0.78rem", fontWeight: 700, color: "#334155", display: "block", marginBottom: 4 }}>
                      ห้ามซ้ำ (วัน)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={newRuleCooldown}
                      onChange={(e) => setNewRuleCooldown(Number(e.target.value) || 0)}
                      style={{ width: "100%", borderRadius: 10, border: "1px solid #CBD5E1", padding: "9px 10px", fontSize: "0.85rem" }}
                    />
                  </div>
                </div>

                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem", fontWeight: 700, color: "#065F46", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={newRuleAutoPublish}
                    onChange={(e) => setNewRuleAutoPublish(e.target.checked)}
                  />
                  โพสต์ขึ้นเพจ Facebook + คอมเมนต์แรกอัตโนมัติเมื่อถึงเวลา
                </label>

                <button
                  type="submit"
                  disabled={savingSchedule}
                  className="ta-ed-btn ta-ed-btn-primary"
                  style={{ marginTop: 4, height: 42, fontSize: "0.9rem", fontWeight: 800 }}
                >
                  <AdminIcon name={savingSchedule ? "clock" : "save"} size={15} />
                  <span>{savingSchedule ? "กำลังบันทึก..." : "บันทึกตารางเวลาโพสต์"}</span>
                </button>
              </form>
            </section>

            {/* RIGHT: Active Schedule Rules List & Heartbeat Guide */}
            <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div
                style={{
                  background: "#FFFFFF",
                  border: "1px solid #E5E7EB",
                  borderRadius: 12,
                  padding: 18,
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <div className="ta-ed-inline" style={{ fontWeight: 800, fontSize: "1rem", color: "#0A192F" }}>
                    <AdminIcon name="calendar" size={16} />
                    <span>ตารางเวลาที่ตั้งไว้ ({scheduleRules.length} รอบ)</span>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      disabled={savingSchedule || scheduleRules.length < 2}
                      onClick={() => void handleDedupeScheduleRules()}
                      className="ta-ed-btn ta-ed-btn-amber"
                      style={{ height: 30, fontSize: "0.75rem" }}
                    >
                      <AdminIcon name="filter" size={13} />
                      <span>ลบรายการซ้ำ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void loadScheduleRules()}
                      className="ta-ed-btn ta-ed-btn-outline"
                      style={{ height: 30, fontSize: "0.75rem" }}
                    >
                      <AdminIcon name={loadingSchedules ? "clock" : "refresh"} size={13} />
                      <span>{loadingSchedules ? "กำลังโหลด..." : "รีเฟรช"}</span>
                    </button>
                  </div>
                </div>

                {scheduleRules.length === 0 ? (
                  <div style={{ padding: 20, textAlign: "center", color: "#64748B", fontSize: "0.86rem", background: "#F8FAFC", borderRadius: 10 }}>
                    ยังไม่มีรอบเวลาที่ตั้งไว้ — เพิ่มจากฟอร์มด้านซ้าย หรือกดปุ่ม <strong>เพิ่มสูตร 4 รอบ/วัน</strong> ด้านบนได้เลย
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {scheduleRules.map((rule) => (
                      <div
                        key={rule.id}
                        style={{
                          border: rule.enabled ? "1px solid #CBD5E1" : "1px dashed #CBD5E1",
                          background: rule.enabled ? "#FFFFFF" : "#F8FAFC",
                          opacity: rule.enabled ? 1 : 0.72,
                          borderRadius: 12,
                          padding: "12px 14px",
                          display: "flex",
                          flexWrap: "wrap",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 10,
                        }}
                      >
                        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <span
                              style={{
                                background: "#0A192F",
                                color: "#36CE66",
                                padding: "3px 10px",
                                borderRadius: 999,
                                fontWeight: 800,
                                fontSize: "0.78rem",
                              }}
                            >
                              {getDayLabelTh(rule.day_of_week)} • {rule.post_time} น.
                            </span>
                            <span style={{ fontWeight: 800, fontSize: "0.88rem", color: "#0F172A" }}>
                              {rule.label || rule.pillar}
                            </span>
                            <span
                              style={{
                                background: "#EFF6FF",
                                color: "#1D4ED8",
                                padding: "2px 8px",
                                borderRadius: 999,
                                fontSize: "0.72rem",
                                fontWeight: 700,
                              }}
                            >
                              {rule.pillar}
                            </span>
                          </div>
                          <div style={{ fontSize: "0.76rem", color: "#475569" }}>
                            ปลายทาง: <strong>{rule.dest || `สุ่มอัตโนมัติ (ไม่ซ้ำ ${rule.cooldown_days} วัน)`}</strong> •{" "}
                            โหมด: <strong>{rule.auto_publish ? "โพสต์เพจทันที" : "สร้างเฉพาะดราฟต์"}</strong>
                            {rule.last_run_date && (
                              <>
                                {" "}• รันล่าสุด: <strong>{rule.last_run_date}</strong> ({rule.last_status || "ok"})
                              </>
                            )}
                          </div>
                          {rule.last_error && (
                            <div className="ta-ed-inline" style={{ fontSize: "0.74rem", color: "#B91C1C" }}>
                              <AdminIcon name="alert_triangle" size={13} />
                              <span>{rule.last_error}</span>
                            </div>
                          )}
                        </div>

                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            onClick={() => void handleToggleScheduleRule(rule)}
                            className="ta-ed-inline"
                            style={{
                              background: rule.enabled ? "#ECFDF5" : "#F8FAFC",
                              color: rule.enabled ? "#047857" : "#475569",
                              border: "1px solid #E5E7EB",
                              borderRadius: 8,
                              padding: "6px 10px",
                              fontSize: "0.75rem",
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            <AdminIcon name={rule.enabled ? "check_circle" : "clock"} size={13} />
                            <span>{rule.enabled ? "เปิดอยู่" : "ปิดอยู่"}</span>
                          </button>
                          <button
                            type="button"
                            disabled={runningTickId !== null}
                            onClick={() => void handleRunScheduleTick(rule.id)}
                            className="ta-ed-inline"
                            style={{
                              background: "#2563EB",
                              color: "#FFFFFF",
                              border: "none",
                              borderRadius: 8,
                              padding: "6px 10px",
                              fontSize: "0.75rem",
                              fontWeight: 800,
                              cursor: runningTickId !== null ? "wait" : "pointer",
                            }}
                          >
                            <AdminIcon name={runningTickId === rule.id ? "clock" : "youtube"} size={13} />
                            <span>{runningTickId === rule.id ? "กำลังรัน..." : "รันทดสอบทันที"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteScheduleRule(rule)}
                            className="ta-ed-inline"
                            style={{
                              background: "#FEF2F2",
                              color: "#B91C1C",
                              border: "1px solid #FECACA",
                              borderRadius: 8,
                              padding: "6px 10px",
                              fontSize: "0.75rem",
                              fontWeight: 800,
                              cursor: "pointer",
                            }}
                          >
                            <AdminIcon name="trash" size={13} />
                            <span>ลบ</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Queued Blog Articles & Scheduled One-Off Posts */}
              <div
                style={{
                  background: "#FFFFFF",
                  border: "1px solid #E2E8F0",
                  borderRadius: 16,
                  padding: 18,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    marginBottom: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <AdminIcon name="calendar" size={16} />
                      <h3 style={{ margin: 0, fontSize: "0.96rem", fontWeight: 800, color: "#0A192F" }}>
                        คิวโพสต์ตั้งเวลา (บทความ Blog &amp; โพสต์เฉพาะรายครั้ง) ({scheduledQueueItems.length})
                      </h3>
                    </div>
                    <p style={{ margin: "4px 0 0", fontSize: "0.75rem", color: "#64748B" }}>
                      จัดการบทความจาก Blog Studio ที่จัดคิวรอโพสต์บน Facebook Page พร้อมแนบลิงก์ UTM ในคอมเมนต์แรก
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadScheduleRules()}
                    disabled={loadingSchedules}
                    className="ta-ed-btn ta-ed-btn-outline ta-ed-btn-xs"
                  >
                    <AdminIcon name="refresh" size={13} />
                    <span>รีเฟรชคิว</span>
                  </button>
                </div>

                {queueSchemaMissing && (
                  <div
                    style={{
                      background: "#FFFBEB",
                      border: "1px solid #FDE68A",
                      borderRadius: 10,
                      padding: "10px 12px",
                      fontSize: "0.76rem",
                      color: "#92400E",
                      marginBottom: 12,
                    }}
                  >
                    แนะนำให้รัน SQL migration <code>supabase/migrations/011_social_queue_blog_scheduling.sql</code> บน Supabase เพื่อเพิ่มคอลัมน์ <code>post_type</code> และ <code>scheduled_for</code> (ระบบกำลังใช้โหมด Safe Fallback ระหว่างนี้)
                  </div>
                )}

                {scheduledQueueItems.length === 0 ? (
                  <div style={{ padding: "18px 8px", textAlign: "center", color: "#64748B", fontSize: "0.82rem" }}>
                    ยังไม่มีบทความในคิวตั้งเวลา — สามารถกดปุ่ม &ldquo;ส่งเข้าคิว Facebook&rdquo; ได้จากหน้าจัดการบทความ (/admin/blog)
                  </div>
                ) : (
                  <div style={{ display: "grid", gap: 10 }}>
                    {scheduledQueueItems.map((item) => {
                      const isBlog = item.post_type === "blog_article" || Boolean(item.blog_post_id);
                      const isEditing = editingQueueId === item.id;
                      const slotTimeText = formatBangkokDateLabel(
                        item.status === "published" && item.published_at
                          ? item.published_at
                          : item.scheduled_for || item.dep_date
                      );
                      const statusMeta =
                        item.status === "published"
                          ? { label: "โพสต์ลง FB แล้ว", bg: "#DCFCE7", fg: "#166534", border: "#86EFAC" }
                          : item.status === "failed"
                            ? { label: "ส่งไม่สำเร็จ", bg: "#FEE2E2", fg: "#991B1B", border: "#FCA5A5" }
                            : { label: "รอโพสต์ตามเวลา", bg: "#EFF6FF", fg: "#1D4ED8", border: "#BFDBFE" };

                      return (
                        <div
                          key={item.id}
                          style={{
                            border: "1px solid #E2E8F0",
                            borderRadius: 12,
                            padding: 12,
                            background: "#F8FAFC",
                            display: "grid",
                            gap: 10,
                          }}
                        >
                          <div style={{ display: "flex", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
                            {item.image_url && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={item.image_url}
                                alt={item.title}
                                style={{
                                  width: 84,
                                  height: 54,
                                  objectFit: "cover",
                                  borderRadius: 8,
                                  border: "1px solid #CBD5E1",
                                  flexShrink: 0,
                                }}
                              />
                            )}
                            <div style={{ flex: "1 1 240px", minWidth: 0 }}>
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 4 }}>
                                <span
                                  style={{
                                    fontSize: "0.68rem",
                                    fontWeight: 700,
                                    padding: "2px 8px",
                                    borderRadius: 999,
                                    background: isBlog ? "#F1F5F9" : "#F8FAFC",
                                    color: "#0F172A",
                                    border: "1px solid #CBD5E1",
                                  }}
                                >
                                  {isBlog ? "บทความ Blog" : "ตั๋วถูกประจำวัน"}
                                </span>
                                <span
                                  style={{
                                    fontSize: "0.68rem",
                                    fontWeight: 700,
                                    padding: "2px 8px",
                                    borderRadius: 999,
                                    background: statusMeta.bg,
                                    color: statusMeta.fg,
                                    border: `1px solid ${statusMeta.border}`,
                                  }}
                                >
                                  {statusMeta.label}
                                </span>
                                <span style={{ fontSize: "0.72rem", color: "#475569", fontWeight: 600 }}>
                                  {item.status === "published" ? "โพสต์เมื่อ:" : "กำหนดโพสต์:"} {slotTimeText}
                                </span>
                              </div>
                              <div style={{ fontSize: "0.86rem", fontWeight: 800, color: "#0A192F", marginBottom: 4 }}>
                                {item.title}
                              </div>
                              {!isEditing && (
                                <>
                                  <div
                                    style={{
                                      fontSize: "0.77rem",
                                      color: "#334155",
                                      whiteSpace: "pre-line",
                                      display: "-webkit-box",
                                      WebkitLineClamp: 3,
                                      WebkitBoxOrient: "vertical",
                                      overflow: "hidden",
                                    }}
                                  >
                                    {item.caption_text}
                                  </div>
                                  {item.first_comment_text && (
                                    <div style={{ marginTop: 4, fontSize: "0.72rem", color: "#1D4ED8", wordBreak: "break-word" }}>
                                      <strong>คอมเมนต์แรก:</strong> {item.first_comment_text}
                                    </div>
                                  )}
                                  {item.error_message && (
                                    <div style={{ marginTop: 4, fontSize: "0.72rem", color: "#B91C1C" }}>
                                      ข้อผิดพลาด: {item.error_message}
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          </div>

                          {isEditing ? (
                            <div style={{ display: "grid", gap: 8, background: "#FFFFFF", padding: 10, borderRadius: 10, border: "1px solid #CBD5E1" }}>
                              <label style={{ fontSize: "0.74rem", fontWeight: 700, color: "#0F172A" }}>
                                แก้ไขแคปชัน Facebook
                                <textarea
                                  rows={4}
                                  value={editingQueueCaption}
                                  onChange={(e) => setEditingQueueCaption(e.target.value)}
                                  className="ta-ed-textarea"
                                  style={{ marginTop: 4, width: "100%" }}
                                />
                              </label>
                              <label style={{ fontSize: "0.74rem", fontWeight: 700, color: "#0F172A" }}>
                                แก้ไขลิงก์คอมเมนต์แรก
                                <input
                                  type="text"
                                  value={editingQueueFirstComment}
                                  onChange={(e) => setEditingQueueFirstComment(e.target.value)}
                                  className="ta-ed-input"
                                  style={{ marginTop: 4, width: "100%" }}
                                />
                              </label>
                              <label style={{ fontSize: "0.74rem", fontWeight: 700, color: "#0F172A" }}>
                                เปลี่ยนวัน-เวลาตั้งโพสต์ (Asia/Bangkok)
                                <input
                                  type="datetime-local"
                                  value={editingQueueDateTime}
                                  onChange={(e) => setEditingQueueDateTime(e.target.value)}
                                  className="ta-ed-input"
                                  style={{ marginTop: 4, width: "100%", maxWidth: 260 }}
                                />
                              </label>
                              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                <button
                                  type="button"
                                  disabled={savingQueueEditId === item.id}
                                  onClick={() => void handleSaveScheduledQueueEdit(item)}
                                  className="ta-ed-btn ta-ed-btn-primary ta-ed-btn-xs"
                                >
                                  <AdminIcon name="check" size={12} />
                                  <span>{savingQueueEditId === item.id ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={savingQueueEditId === item.id}
                                  onClick={() => setEditingQueueId(null)}
                                  className="ta-ed-btn ta-ed-btn-outline ta-ed-btn-xs"
                                >
                                  <AdminIcon name="x" size={12} />
                                  <span>ยกเลิก</span>
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                              {item.status !== "published" && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleStartEditScheduledQueue(item)}
                                    className="ta-ed-btn ta-ed-btn-outline ta-ed-btn-xs"
                                  >
                                    <AdminIcon name="edit" size={12} />
                                    <span>แก้ไขคิว</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={publishingQueueId === item.id}
                                    onClick={() => void handlePostScheduledQueueNow(item)}
                                    className="ta-ed-btn ta-ed-btn-fb ta-ed-btn-xs"
                                  >
                                    <AdminIcon name="send" size={12} />
                                    <span>
                                      {publishingQueueId === item.id
                                        ? "กำลังโพสต์..."
                                        : "โพสต์ทันที (+ คอมเมนต์แรก)"}
                                    </span>
                                  </button>
                                </>
                              )}
                              {item.fb_post_id && (
                                <a
                                  href={`https://www.facebook.com/${item.fb_post_id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ta-ed-btn ta-ed-btn-outline ta-ed-btn-xs"
                                >
                                  <AdminIcon name="external_link" size={12} />
                                  <span>ดูโพสต์ FB</span>
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleDeleteScheduledQueueItem(item)}
                                className="ta-ed-btn ta-ed-btn-outline ta-ed-btn-xs"
                                style={{ marginLeft: "auto", color: "#B91C1C", borderColor: "#FECACA" }}
                              >
                                <AdminIcon name="trash" size={12} />
                                <span>ลบ</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Heartbeat Cron Status */}
              <div
                style={{
                  background: "#FFFFFF",
                  border: "1px solid #E5E7EB",
                  color: "#334155",
                  borderRadius: 12,
                  padding: 16,
                  fontSize: "0.8rem",
                  lineHeight: 1.6,
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <div className="ta-ed-inline" style={{ fontWeight: 800, color: "#0A192F", fontSize: "0.88rem" }}>
                  <AdminIcon name="zap" size={15} />
                  <span>ระบบปลุกอัตโนมัติ (Cloudflare Cron Trigger ทุก 15 นาที)</span>
                </div>
                <div className="ta-ed-inline" style={{ alignItems: "flex-start" }}>
                  <AdminIcon name="check_circle" size={14} />
                  <span>
                    <strong>เปิดใช้งานแล้วบน Cloudflare Worker:</strong> ระบบจะปลุก Endpoint{" "}
                    <code>/api/admin/social/tick</code> อัตโนมัติทุกๆ <strong>15 นาที</strong> (<code>*/15 * * * *</code>) โดยไม่ต้องสมัครเว็บนอกเพิ่ม
                  </span>
                </div>
                <div className="ta-ed-inline">
                  <AdminIcon name={cronSecretConfigured ? "lock" : "alert_triangle"} size={14} />
                  <span>
                    สถานะความปลอดภัย <code>CRON_SECRET</code>:{" "}
                    {cronSecretConfigured ? "ตั้งค่าบน Cloudflare Worker แล้ว" : "รอตรวจสอบการตั้งค่า CRON_SECRET"}
                  </span>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
