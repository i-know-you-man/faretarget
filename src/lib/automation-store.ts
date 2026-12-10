import {
  getSupabaseBlogConfig,
  sanitizeSlug,
  supabaseHeaders,
} from "./blog-store";
import type {
  BlogTopicQueueItem,
  TopicQueueStatus,
  UpsertTopicQueueInput,
} from "./blog-types";

const g = globalThis as unknown as {
  __ftTopicQueue?: BlogTopicQueueItem[];
  __ftTopicQueueLoadedDisk?: boolean;
};

const SEED_QUEUE: BlogTopicQueueItem[] = [
  {
    id: "queue-bkk-osaka-kix",
    topic: "บินโอซาก้า (KIX) จากสุวรรณภูมิ vs ดอนเมือง 2026: เทียบเวลา ราคา และค่ารถไฟ Nankai/Haruka",
    target_slug: "bkk-dmk-to-osaka-kix-guide",
    category: "airport-compare",
    origin: "BKK,DMK",
    dest: "METRO_OSA",
    reference_urls: [
      "https://www.kansai-airport.or.jp/en/access",
      "https://www.howto-osaka.com/en/traffic/train/",
    ],
    extra_instructions:
      "เน้นเปรียบเทียบการเดินทางเข้าเมืองนัมบะและชินโอซาก้า พร้อมคำแนะนำเวลาบินดึกจากดอนเมือง",
    priority: 20,
    status: "queued",
    generate_infographic: true,
    generate_ai_cover: true,
    generated_post_id: null,
    ai_provider: "",
    error_message: "",
    last_run_at: null,
    created_at: "2026-11-28T04:00:00.000Z",
    updated_at: "2026-11-28T04:00:00.000Z",
  },
  {
    id: "queue-bkk-seoul-icn-pus",
    topic: "เที่ยวเกาหลีใต้ลงอินชอน (ICN) หรือปูซาน (PUS) แบบไหนตั๋วคุ้มกว่าช่วงใบไม้เปลี่ยนสี-หน้าหนาว",
    target_slug: "seoul-icn-vs-busan-pus-flight-guide",
    category: "guides",
    origin: "BKK,DMK",
    dest: "COUNTRY_KR",
    reference_urls: [
      "https://english.visitkorea.or.kr/",
      "https://www.airport.kr/ap/en/tpt/direction/getDirection.do",
    ],
    extra_instructions:
      "รวมทริคเช็กตั๋ว Open-Jaw ลงโซลกลับปูซานด้วยระบบค้นหา 2 แถวของ FareTarget",
    priority: 15,
    status: "queued",
    generate_infographic: true,
    generate_ai_cover: true,
    generated_post_id: null,
    ai_provider: "",
    error_message: "",
    last_run_at: null,
    created_at: "2026-11-28T04:05:00.000Z",
    updated_at: "2026-11-28T04:05:00.000Z",
  },
  {
    id: "queue-bkk-taipei-tpe",
    topic: "คู่มือจองตั๋วไปไทเป (TPE) Full-Service vs Low-Cost รวมค่าน้ำหนักกระเป๋าแล้วต่างกันกี่บาท?",
    target_slug: "taipei-tpe-full-service-vs-lcc-baggage",
    category: "deals-tips",
    origin: "BKK,DMK",
    dest: "COUNTRY_TW",
    reference_urls: [
      "https://www.taoyuan-airport.com/main_en/",
      "https://eng.taiwan.net.tw/",
    ],
    extra_instructions: "ทำตารางเทียบน้ำหนักกระเป๋า 20 กก. ของ EVA Air, China Airlines, STARLUX และ Low-Cost",
    priority: 10,
    status: "queued",
    generate_infographic: true,
    generate_ai_cover: true,
    generated_post_id: null,
    ai_provider: "",
    error_message: "",
    last_run_at: null,
    created_at: "2026-11-28T04:10:00.000Z",
    updated_at: "2026-11-28T04:10:00.000Z",
  },
];

async function persistLocalQueue(items: BlogTopicQueueItem[]): Promise<void> {
  g.__ftTopicQueue = items;
  g.__ftTopicQueueLoadedDisk = true;
  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const filePath = path.join(process.cwd(), ".local-blog-queue.json");
    await fs.writeFile(filePath, JSON.stringify(items, null, 2), "utf8");
  } catch {
    // Edge runtime / read-only filesystem safe
  }
}

async function loadLocalQueue(): Promise<BlogTopicQueueItem[]> {
  if (g.__ftTopicQueue && g.__ftTopicQueueLoadedDisk) {
    return g.__ftTopicQueue;
  }
  const cloned = SEED_QUEUE.map((q) => ({ ...q, reference_urls: [...q.reference_urls] }));
  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const filePath = path.join(process.cwd(), ".local-blog-queue.json");
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as BlogTopicQueueItem[];
    if (Array.isArray(parsed)) {
      g.__ftTopicQueue = parsed;
      g.__ftTopicQueueLoadedDisk = true;
      return parsed;
    }
  } catch {
    // Disk read skipped if file does not exist yet
  }
  g.__ftTopicQueue = cloned;
  g.__ftTopicQueueLoadedDisk = true;
  await persistLocalQueue(cloned);
  return cloned;
}

function normalizeQueueRow(r: Record<string, unknown>): BlogTopicQueueItem {
  return {
    id: String(r.id || ""),
    topic: String(r.topic || ""),
    target_slug: String(r.target_slug || ""),
    lang: r.lang === "en" ? "en" : r.lang === "de" ? "de" : "th",
    translation_group_id: r.translation_group_id ? String(r.translation_group_id) : null,
    category: String(r.category || "guides"),
    origin: String(r.origin || "BKK,DMK"),
    dest: String(r.dest || ""),
    reference_urls: Array.isArray(r.reference_urls)
      ? r.reference_urls.map((u) => String(u)).filter(Boolean)
      : [],
    extra_instructions: String(r.extra_instructions || ""),
    priority: Number(r.priority ?? 10),
    status: (r.status as TopicQueueStatus) || "queued",
    generate_infographic: r.generate_infographic !== false,
    generate_ai_cover: r.generate_ai_cover !== false,
    generated_post_id: r.generated_post_id ? String(r.generated_post_id) : null,
    ai_provider: String(r.ai_provider || ""),
    error_message: String(r.error_message || ""),
    last_run_at: r.last_run_at ? String(r.last_run_at) : null,
    created_at: String(r.created_at || new Date().toISOString()),
    updated_at: String(r.updated_at || new Date().toISOString()),
  };
}

export async function listTopicQueue(statusFilter?: string): Promise<BlogTopicQueueItem[]> {
  const sb = getSupabaseBlogConfig();
  if (sb.writeConfigured) {
    const qs = new URLSearchParams({
      order: "priority.desc,created_at.asc",
      select: "*",
      limit: "200",
    });
    if (statusFilter && statusFilter !== "all") {
      qs.set("status", `eq.${statusFilter}`);
    }
    const resp = await fetch(`${sb.url}/rest/v1/blog_topic_queue?${qs.toString()}`, {
      headers: supabaseHeaders(sb.serviceKey),
      cache: "no-store",
    });
    if (!resp.ok) {
      throw new Error(`Supabase topic queue query failed (${resp.status})`);
    }
    const json = (await resp.json()) as Array<Record<string, unknown>>;
    return Array.isArray(json) ? json.map(normalizeQueueRow) : [];
  }

  const local = await loadLocalQueue();
  let rows = [...local].sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return a.created_at.localeCompare(b.created_at);
  });
  if (statusFilter && statusFilter !== "all") {
    rows = rows.filter((q) => q.status === statusFilter);
  }
  return rows;
}

export async function getTopicQueueById(id: string): Promise<BlogTopicQueueItem | null> {
  const sb = getSupabaseBlogConfig();
  if (sb.writeConfigured) {
    const qs = new URLSearchParams({
      id: `eq.${id}`,
      select: "*",
      limit: "1",
    });
    const resp = await fetch(`${sb.url}/rest/v1/blog_topic_queue?${qs.toString()}`, {
      headers: supabaseHeaders(sb.serviceKey),
      cache: "no-store",
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as Array<Record<string, unknown>>;
    return Array.isArray(json) && json[0] ? normalizeQueueRow(json[0]) : null;
  }
  const local = await loadLocalQueue();
  return local.find((q) => q.id === id) || null;
}

export async function getNextQueuedTopic(): Promise<BlogTopicQueueItem | null> {
  const queued = await listTopicQueue("queued");
  return queued[0] || null;
}

export async function upsertTopicQueueItem(
  input: UpsertTopicQueueInput
): Promise<BlogTopicQueueItem> {
  const nowIso = new Date().toISOString();
  const cleanRefs = Array.isArray(input.reference_urls)
    ? input.reference_urls.map((u) => String(u).trim()).filter(Boolean).slice(0, 8)
    : [];

  const sb = getSupabaseBlogConfig();
  if (sb.writeConfigured) {
    const existing = input.id ? await getTopicQueueById(input.id) : null;
    const payload: Record<string, unknown> = {
      topic: (input.topic || existing?.topic || "").trim(),
      target_slug: sanitizeSlug(input.target_slug ?? existing?.target_slug ?? ""),
      lang: input.lang ? (input.lang === "en" ? "en" : input.lang === "de" ? "de" : "th") : existing?.lang || "th",
      translation_group_id:
        input.translation_group_id !== undefined
          ? input.translation_group_id
          : existing?.translation_group_id ?? null,
      category: (input.category || existing?.category || "guides").trim(),
      origin: (input.origin ?? existing?.origin ?? "BKK,DMK").trim(),
      dest: (input.dest ?? existing?.dest ?? "").trim(),
      reference_urls: input.reference_urls ? cleanRefs : existing?.reference_urls || [],
      extra_instructions: (input.extra_instructions ?? existing?.extra_instructions ?? "").trim(),
      priority: Number.isFinite(input.priority) ? Number(input.priority) : existing?.priority ?? 10,
      status: input.status || existing?.status || "queued",
      generate_infographic:
        input.generate_infographic !== undefined
          ? input.generate_infographic
          : existing?.generate_infographic ?? true,
      generate_ai_cover:
        input.generate_ai_cover !== undefined
          ? input.generate_ai_cover
          : existing?.generate_ai_cover ?? true,
      generated_post_id:
        input.generated_post_id !== undefined
          ? input.generated_post_id
          : existing?.generated_post_id ?? null,
      ai_provider: input.ai_provider ?? existing?.ai_provider ?? "",
      error_message: input.error_message ?? existing?.error_message ?? "",
      last_run_at:
        input.last_run_at !== undefined ? input.last_run_at : existing?.last_run_at ?? null,
      updated_at: nowIso,
    };

    const endpoint = existing
      ? `${sb.url}/rest/v1/blog_topic_queue?id=eq.${encodeURIComponent(existing.id)}`
      : `${sb.url}/rest/v1/blog_topic_queue`;
    let resp = await fetch(endpoint, {
      method: existing ? "PATCH" : "POST",
      headers: {
        ...supabaseHeaders(sb.serviceKey, true),
        Prefer: "return=representation",
      },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      const errTxt = await resp.text();
      if (errTxt.includes("lang") || errTxt.includes("translation_group_id")) {
        const legacyPayload = { ...payload };
        delete legacyPayload.lang;
        delete legacyPayload.translation_group_id;
        resp = await fetch(endpoint, {
          method: existing ? "PATCH" : "POST",
          headers: {
            ...supabaseHeaders(sb.serviceKey, true),
            Prefer: "return=representation",
          },
          body: JSON.stringify(legacyPayload),
        });
      } else {
        throw new Error(`Failed saving topic queue (${resp.status}): ${errTxt.slice(0, 160)}`);
      }
    }
    if (!resp.ok) {
      const errTxt = await resp.text();
      throw new Error(`Failed saving topic queue (${resp.status}): ${errTxt.slice(0, 160)}`);
    }
    const json = (await resp.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(json) || !json[0]) {
      throw new Error("Supabase returned empty topic queue row");
    }
    return normalizeQueueRow(json[0]);
  }

  const items = await loadLocalQueue();
  const idx = input.id ? items.findIndex((q) => q.id === input.id) : -1;
  const prev = idx >= 0 ? items[idx] : null;
  const saved: BlogTopicQueueItem = {
    id: prev?.id || crypto.randomUUID(),
    topic: (input.topic || prev?.topic || "").trim(),
    target_slug: sanitizeSlug(input.target_slug ?? prev?.target_slug ?? ""),
    lang: input.lang ? (input.lang === "en" ? "en" : input.lang === "de" ? "de" : "th") : prev?.lang || "th",
    translation_group_id:
      input.translation_group_id !== undefined
        ? input.translation_group_id
        : prev?.translation_group_id ?? null,
    category: (input.category || prev?.category || "guides").trim(),
    origin: (input.origin ?? prev?.origin ?? "BKK,DMK").trim(),
    dest: (input.dest ?? prev?.dest ?? "").trim(),
    reference_urls: input.reference_urls ? cleanRefs : prev?.reference_urls || [],
    extra_instructions: (input.extra_instructions ?? prev?.extra_instructions ?? "").trim(),
    priority: Number.isFinite(input.priority) ? Number(input.priority) : prev?.priority ?? 10,
    status: input.status || prev?.status || "queued",
    generate_infographic:
      input.generate_infographic !== undefined
        ? input.generate_infographic
        : prev?.generate_infographic ?? true,
    generate_ai_cover:
      input.generate_ai_cover !== undefined
        ? input.generate_ai_cover
        : prev?.generate_ai_cover ?? true,
    generated_post_id:
      input.generated_post_id !== undefined
        ? input.generated_post_id
        : prev?.generated_post_id ?? null,
    ai_provider: input.ai_provider ?? prev?.ai_provider ?? "",
    error_message: input.error_message ?? prev?.error_message ?? "",
    last_run_at: input.last_run_at !== undefined ? input.last_run_at : prev?.last_run_at ?? null,
    created_at: prev?.created_at || nowIso,
    updated_at: nowIso,
  };

  if (idx >= 0) {
    items[idx] = saved;
  } else {
    items.unshift(saved);
  }
  await persistLocalQueue(items);
  return saved;
}

export async function deleteTopicQueueItem(id: string): Promise<boolean> {
  const sb = getSupabaseBlogConfig();
  if (sb.writeConfigured) {
    const resp = await fetch(
      `${sb.url}/rest/v1/blog_topic_queue?id=eq.${encodeURIComponent(id)}`,
      {
        method: "DELETE",
        headers: supabaseHeaders(sb.serviceKey),
      }
    );
    return resp.ok;
  }
  const items = await loadLocalQueue();
  const next = items.filter((q) => q.id !== id);
  if (next.length === items.length) return false;
  await persistLocalQueue(next);
  return true;
}
