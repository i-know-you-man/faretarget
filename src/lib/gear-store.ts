import { getCachedValue, setCachedValue } from "./cache";
import {
  DEFAULT_GEAR_PRODUCTS,
  DISABLED_GEAR_MERCHANTS,
  type GearCategory,
  type GearMerchant,
  type GearProduct,
  type GearRouteMode,
} from "./gear-catalog";

const PUBLIC_GEAR_CACHE_KEY = "gear:public_products:v1";
const PUBLIC_GEAR_TTL_MS = 15 * 60 * 1000;

const g = globalThis as unknown as {
  __taGearTableMissingUntil?: number;
  __taLocalGearProducts?: GearProduct[];
};

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ""
  ).trim();
  return { url, key, configured: Boolean(url && key) };
}

function buildSupabaseHeaders(apiKey: string, json = false): Record<string, string> {
  const headers: Record<string, string> = { apikey: apiKey };
  if (apiKey.startsWith("eyJ") && apiKey.split(".").length === 3) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  if (json) {
    headers["Content-Type"] = "application/json";
  }
  return headers;
}

export function isSupabaseGearConfigured(): boolean {
  return getSupabaseConfig().configured;
}

export function invalidateGearCache(): void {
  // Overwrite with empty expired TTL so next request refreshes cleanly
  setCachedValue<GearProduct[] | null>(PUBLIC_GEAR_CACHE_KEY, null, 1);
}

function normalizeStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val
      .map((item) => String(item || "").trim())
      .filter(Boolean);
  }
  if (typeof val === "string") {
    return val
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeGearRow(row: Record<string, unknown>): GearProduct {
  const merchant = String(row.merchant || "klook").toLowerCase() as GearMerchant;
  const isAmazon = merchant === "amazon";
  const rawPrice =
    row.price_hint_thb === null || row.price_hint_thb === undefined || row.price_hint_thb === ""
      ? null
      : Number(row.price_hint_thb);

  return {
    id: row.id ? String(row.id) : undefined,
    slug: String(row.slug || "").trim(),
    category: String(row.category || "klook") as GearCategory,
    merchant,
    route_mode: isAmazon
      ? "direct_beacon"
      : (String(row.route_mode || "redirect") as GearRouteMode),
    title_th: String(row.title_th || ""),
    title_en: String(row.title_en || ""),
    subtitle_th: String(row.subtitle_th || ""),
    subtitle_en: String(row.subtitle_en || ""),
    badge_th: String(row.badge_th || ""),
    badge_en: String(row.badge_en || ""),
    cta_th: String(row.cta_th || ""),
    cta_en: String(row.cta_en || ""),
    image_url: String(row.image_url || ""),
    affiliate_url: String(row.affiliate_url || ""),
    fallback_url: String(row.fallback_url || ""),
    price_hint_thb:
      isAmazon || rawPrice === null || !Number.isFinite(rawPrice) ? null : rawPrice,
    country_code: String(row.country_code || "GLOBAL").toUpperCase(),
    region_slug: String(row.region_slug || "GLOBAL"),
    province_slugs: normalizeStringArray(row.province_slugs).map((s) => s.toLowerCase()),
    airport_codes: normalizeStringArray(row.airport_codes).map((s) => s.toUpperCase()),
    target_lang: (["th", "en", "de", "all"].includes(String(row.target_lang || "all"))
      ? String(row.target_lang)
      : "all") as "th" | "en" | "de" | "all",
    placements: normalizeStringArray(row.placements),
    priority: Number.isFinite(Number(row.priority)) ? Number(row.priority) : 100,
    is_active: row.is_active !== false,
    click_count: Number.isFinite(Number(row.click_count)) ? Number(row.click_count) : 0,
    created_at: row.created_at ? String(row.created_at) : undefined,
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function getLocalProducts(): GearProduct[] {
  if (!g.__taLocalGearProducts) {
    g.__taLocalGearProducts = DEFAULT_GEAR_PRODUCTS.map((p, idx) => ({
      ...p,
      id: `local-${idx + 1}`,
    }));
  }
  return g.__taLocalGearProducts;
}

export async function getPublicGearProducts(): Promise<{
  products: GearProduct[];
  source: "supabase" | "default_catalog";
}> {
  const filterEnabled = (list: GearProduct[]) =>
    list.filter((p) => p.is_active && !DISABLED_GEAR_MERCHANTS.has(p.merchant));

  const cached = getCachedValue<GearProduct[]>(PUBLIC_GEAR_CACHE_KEY);
  if (cached && cached.length > 0) {
    return { products: filterEnabled(cached), source: "supabase" };
  }

  const sb = getSupabaseConfig();
  if (!sb.configured || Date.now() < (g.__taGearTableMissingUntil || 0)) {
    return { products: filterEnabled(getLocalProducts()), source: "default_catalog" };
  }

  try {
    const qs = new URLSearchParams({
      is_active: "eq.true",
      order: "priority.asc,created_at.desc",
      limit: "200",
    });
    const resp = await fetch(`${sb.url}/rest/v1/affiliate_products?${qs.toString()}`, {
      headers: buildSupabaseHeaders(sb.key),
      signal: AbortSignal.timeout(3000),
    });

    if (resp.status === 404) {
      g.__taGearTableMissingUntil = Date.now() + 5 * 60_000;
      return { products: filterEnabled(getLocalProducts()), source: "default_catalog" };
    }
    if (!resp.ok) {
      return { products: filterEnabled(getLocalProducts()), source: "default_catalog" };
    }

    const rows = (await resp.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(rows) || rows.length === 0) {
      return { products: filterEnabled(getLocalProducts()), source: "default_catalog" };
    }

    const normalized = rows.map(normalizeGearRow);
    const existingSlugs = new Set(normalized.map((p) => p.slug));
    const missingDachDefaults = DEFAULT_GEAR_PRODUCTS.filter(
      (p) => p.slug.startsWith("klook-dach-") && !existingSlugs.has(p.slug)
    );
    const combined = [...normalized, ...missingDachDefaults];
    setCachedValue(PUBLIC_GEAR_CACHE_KEY, combined, PUBLIC_GEAR_TTL_MS);
    return { products: filterEnabled(combined), source: "supabase" };
  } catch {
    return { products: filterEnabled(getLocalProducts()), source: "default_catalog" };
  }
}

export async function getGearProductBySlug(slug: string): Promise<GearProduct | null> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!cleanSlug) return null;

  const { products } = await getPublicGearProducts();
  const hit = products.find((p) => p.slug.toLowerCase() === cleanSlug);
  if (hit) return hit;

  const fallback = DEFAULT_GEAR_PRODUCTS.find((p) => p.slug.toLowerCase() === cleanSlug);
  return fallback || null;
}

export async function listAdminGearProducts(): Promise<{
  products: GearProduct[];
  storageMode: "supabase" | "default_catalog";
  tableReady: boolean;
}> {
  const sb = getSupabaseConfig();
  if (!sb.configured) {
    return {
      products: getLocalProducts(),
      storageMode: "default_catalog",
      tableReady: false,
    };
  }

  try {
    const qs = new URLSearchParams({
      order: "priority.asc,created_at.desc",
      limit: "300",
    });
    const resp = await fetch(`${sb.url}/rest/v1/affiliate_products?${qs.toString()}`, {
      headers: buildSupabaseHeaders(sb.key),
      signal: AbortSignal.timeout(4000),
    });

    if (resp.status === 404) {
      return {
        products: getLocalProducts(),
        storageMode: "default_catalog",
        tableReady: false,
      };
    }
    if (!resp.ok) {
      throw new Error(`Supabase list failed (${resp.status})`);
    }

    const rows = (await resp.json()) as Array<Record<string, unknown>>;
    return {
      products: Array.isArray(rows) ? rows.map(normalizeGearRow) : [],
      storageMode: "supabase",
      tableReady: true,
    };
  } catch {
    return {
      products: getLocalProducts(),
      storageMode: "default_catalog",
      tableReady: false,
    };
  }
}

export function validateSafeHttpsUrl(rawUrl: string): string {
  const clean = (rawUrl || "").trim();
  if (!clean) throw new Error("กรุณาระบุ Affiliate URL");
  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    throw new Error("รูปแบบ URL ไม่ถูกต้อง");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("รองรับเฉพาะ URL ที่ขึ้นต้นด้วย https:// เท่านั้น");
  }
  return parsed.toString();
}

export function slugifyGearSlug(input: string): string {
  return (input || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export async function upsertGearProduct(
  input: Partial<GearProduct> & { id?: string }
): Promise<GearProduct> {
  const titleTh = String(input.title_th || "").trim();
  if (!titleTh) throw new Error("กรุณาระบุชื่อสินค้า/แพ็กเกจ (ภาษาไทย)");

  const affiliateUrl = validateSafeHttpsUrl(String(input.affiliate_url || ""));
  const fallbackUrl = input.fallback_url ? validateSafeHttpsUrl(String(input.fallback_url)) : "";

  const slug = slugifyGearSlug(String(input.slug || titleTh)) || `gear-${Date.now()}`;
  const merchant = (String(input.merchant || "klook").toLowerCase() as GearMerchant);
  const isAmazon = merchant === "amazon";
  const routeMode: GearRouteMode = isAmazon
    ? "direct_beacon"
    : input.route_mode === "direct_beacon"
      ? "direct_beacon"
      : "redirect";

  const priceRaw =
    isAmazon || input.price_hint_thb === null || input.price_hint_thb === undefined
      ? null
      : Number(input.price_hint_thb);

  const payload = {
    slug,
    category: (input.category || "klook") as GearCategory,
    merchant,
    route_mode: routeMode,
    title_th: titleTh,
    title_en: String(input.title_en || "").trim() || titleTh,
    subtitle_th: String(input.subtitle_th || "").trim(),
    subtitle_en: String(input.subtitle_en || "").trim(),
    badge_th: String(input.badge_th || "").trim(),
    badge_en: String(input.badge_en || "").trim(),
    cta_th: String(input.cta_th || "").trim() || "ดูรายละเอียด ↗",
    cta_en: String(input.cta_en || "").trim() || "View Deal ↗",
    image_url: String(input.image_url || "").trim() || "/images/gear/klook-thailand.jpg",
    affiliate_url: affiliateUrl,
    fallback_url: fallbackUrl,
    price_hint_thb: priceRaw !== null && Number.isFinite(priceRaw) && priceRaw > 0 ? priceRaw : null,
    country_code: String(input.country_code || "GLOBAL").trim().toUpperCase() || "GLOBAL",
    region_slug: String(input.region_slug || "GLOBAL").trim() || "GLOBAL",
    province_slugs: normalizeStringArray(input.province_slugs).map((s) => s.toLowerCase()),
    airport_codes: normalizeStringArray(input.airport_codes).map((s) => s.toUpperCase()),
    target_lang: (["th", "en", "de", "all"].includes(String(input.target_lang || "all"))
      ? String(input.target_lang)
      : "all") as "th" | "en" | "de" | "all",
    placements:
      normalizeStringArray(input.placements).length > 0
        ? normalizeStringArray(input.placements)
        : ["home", "route_guide", "blog"],
    priority: Number.isFinite(Number(input.priority)) ? Number(input.priority) : 100,
    is_active: input.is_active !== false,
    updated_at: new Date().toISOString(),
  };

  const sb = getSupabaseConfig();
  if (!sb.configured || Date.now() < (g.__taGearTableMissingUntil || 0)) {
    const list = getLocalProducts();
    const existingIdx = list.findIndex(
      (p) => (input.id && p.id === input.id) || p.slug === payload.slug
    );
    const saved: GearProduct = {
      ...payload,
      id: existingIdx >= 0 ? list[existingIdx].id : `local-${Date.now()}`,
      click_count: existingIdx >= 0 ? list[existingIdx].click_count : 0,
      created_at: existingIdx >= 0 ? list[existingIdx].created_at : new Date().toISOString(),
    };
    if (existingIdx >= 0) list[existingIdx] = saved;
    else list.unshift(saved);
    invalidateGearCache();
    return saved;
  }

  let resp: Response;
  if (input.id && !input.id.startsWith("local-")) {
    resp = await fetch(
      `${sb.url}/rest/v1/affiliate_products?id=eq.${encodeURIComponent(input.id)}`,
      {
        method: "PATCH",
        headers: {
          ...buildSupabaseHeaders(sb.key, true),
          Prefer: "return=representation",
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      }
    );
  } else {
    resp = await fetch(`${sb.url}/rest/v1/affiliate_products?on_conflict=slug`, {
      method: "POST",
      headers: {
        ...buildSupabaseHeaders(sb.key, true),
        Prefer: "resolution=merge-duplicates,return=representation",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
  }

  if (!resp.ok) {
    const txt = await resp.text().catch(() => "");
    throw new Error(`บันทึกข้อมูลลง Supabase ไม่สำเร็จ (${resp.status}): ${txt.slice(0, 180)}`);
  }

  const rows = (await resp.json()) as Array<Record<string, unknown>>;
  invalidateGearCache();
  return normalizeGearRow(rows[0] || payload);
}

export async function setGearProductActive(id: string, isActive: boolean): Promise<void> {
  const sb = getSupabaseConfig();
  if (!sb.configured || id.startsWith("local-")) {
    const list = getLocalProducts();
    const item = list.find((p) => p.id === id);
    if (item) {
      item.is_active = isActive;
      item.updated_at = new Date().toISOString();
    }
    invalidateGearCache();
    return;
  }

  const resp = await fetch(
    `${sb.url}/rest/v1/affiliate_products?id=eq.${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      headers: buildSupabaseHeaders(sb.key, true),
      body: JSON.stringify({
        is_active: isActive,
        updated_at: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(4000),
    }
  );
  if (!resp.ok) {
    throw new Error(`อัปเดตสถานะไม่สำเร็จ (${resp.status})`);
  }
  invalidateGearCache();
}

export async function deleteGearProduct(id: string): Promise<void> {
  const sb = getSupabaseConfig();
  if (!sb.configured || id.startsWith("local-")) {
    g.__taLocalGearProducts = getLocalProducts().filter((p) => p.id !== id);
    invalidateGearCache();
    return;
  }

  const resp = await fetch(
    `${sb.url}/rest/v1/affiliate_products?id=eq.${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      headers: buildSupabaseHeaders(sb.key),
      signal: AbortSignal.timeout(5000),
    }
  );
  if (!resp.ok) {
    throw new Error(`ลบรายการไม่สำเร็จ (${resp.status})`);
  }
  invalidateGearCache();
}

export async function seedDefaultGearProducts(): Promise<{ inserted: number }> {
  const sb = getSupabaseConfig();
  if (!sb.configured) {
    throw new Error("ยังไม่ได้ตั้งค่า SUPABASE_URL และ SUPABASE_SERVICE_ROLE_KEY");
  }

  const rows = DEFAULT_GEAR_PRODUCTS.map((p) => ({
    slug: p.slug,
    category: p.category,
    merchant: p.merchant,
    route_mode: p.route_mode,
    title_th: p.title_th,
    title_en: p.title_en,
    subtitle_th: p.subtitle_th,
    subtitle_en: p.subtitle_en,
    badge_th: p.badge_th,
    badge_en: p.badge_en,
    cta_th: p.cta_th,
    cta_en: p.cta_en,
    image_url: p.image_url,
    affiliate_url: p.affiliate_url,
    fallback_url: p.fallback_url,
    price_hint_thb: p.price_hint_thb,
    country_code: p.country_code,
    region_slug: p.region_slug,
    province_slugs: p.province_slugs,
    airport_codes: p.airport_codes,
    target_lang: p.target_lang,
    placements: p.placements,
    priority: p.priority,
    is_active: p.is_active,
    updated_at: new Date().toISOString(),
  }));

  const resp = await fetch(`${sb.url}/rest/v1/affiliate_products?on_conflict=slug`, {
    method: "POST",
    headers: {
      ...buildSupabaseHeaders(sb.key, true),
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify(rows),
    signal: AbortSignal.timeout(8000),
  });

  if (!resp.ok) {
    const txt = await resp.text().catch(() => "");
    throw new Error(`นำเข้าข้อมูลไม่สำเร็จ (${resp.status}): ${txt.slice(0, 200)}`);
  }

  invalidateGearCache();
  return { inserted: rows.length };
}

const TRAVELPAYOUTS_KEY_TO_HOST: Record<string, string> = {
  klook: "klook.com",
  airalo: "airalo.com",
  "12go": "12go.asia",
  ekta: "ektatraveling.com",
};

function parseSubscribedPrograms(): Array<{
  hostMatch: string;
  pId: string;
  campaignId?: string;
}> {
  const raw = (process.env.TRAVELPAYOUTS_SUBSCRIBED_PROGRAMS || "").trim();
  if (!raw) return [];
  const out: Array<{ hostMatch: string; pId: string; campaignId?: string }> = [];
  for (const part of raw.split(",")) {
    const [kRaw, pRaw, cRaw] = part.split(":").map((s) => (s || "").trim().toLowerCase());
    const pId = (pRaw || "").replace(/[^0-9]/g, "");
    const campaignId = (cRaw || "").replace(/[^0-9]/g, "") || undefined;
    const hostMatch = TRAVELPAYOUTS_KEY_TO_HOST[kRaw] || (kRaw.includes(".") ? kRaw : "");
    if (hostMatch && pId) {
      out.push({ hostMatch, pId, campaignId });
    }
  }
  return out;
}

export function buildTrackedPartnerUrl(rawUrl: string, subId: string): string {
  const clean = (rawUrl || "").trim();
  if (!clean) return "https://faretarget.com/";

  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    return "https://faretarget.com/";
  }

  const host = parsed.hostname.toLowerCase();
  const marker = (process.env.TRAVELPAYOUTS_MARKER || "").trim();
  const trs = (process.env.TRAVELPAYOUTS_TRS || "").trim();

  // Travelpayouts Link Generator shortlinks -> return untouched
  if (host.endsWith(".tpo.lu") || host.endsWith(".tpo.li") || host === "tp.st") {
    return parsed.toString();
  }

  // Already a Travelpayouts redirect URL -> preserve existing trs/p/marker and attach sub_id
  if (host === "tp.media" || host.endsWith(".travelpayouts.com")) {
    if (marker && !parsed.searchParams.has("marker")) {
      parsed.searchParams.set("marker", marker);
    }
    if (trs && !parsed.searchParams.has("trs")) {
      parsed.searchParams.set("trs", trs);
    }
    parsed.searchParams.set("sub_id", subId);
    return parsed.toString();
  }

  // Opt-in auto-wrapping ONLY for explicitly subscribed Travelpayouts programs
  const subscribed = parseSubscribedPrograms();
  const tpMatch = subscribed.find(
    (item) => host === item.hostMatch || host.endsWith(`.${item.hostMatch}`)
  );
  if (tpMatch && marker) {
    if (tpMatch.hostMatch === "klook.com" && !parsed.searchParams.has("utm_content")) {
      parsed.searchParams.set("utm_content", subId);
    }
    const tpUrl = new URL("https://tp.media/r");
    if (tpMatch.campaignId) tpUrl.searchParams.set("campaign_id", tpMatch.campaignId);
    tpUrl.searchParams.set("marker", marker);
    tpUrl.searchParams.set("p", tpMatch.pId);
    if (trs) tpUrl.searchParams.set("trs", trs);
    tpUrl.searchParams.set("u", parsed.toString());
    tpUrl.searchParams.set("sub_id", subId);
    return tpUrl.toString();
  }

  return parsed.toString();
}

export async function recordGearClick(input: {
  productSlug: string;
  merchant: string;
  category: string;
  placement: string;
  contextDest: string;
  regionSlug?: string;
  provinceSlug?: string;
  lang: string;
  targetUrl: string;
  isDynamicFallback?: boolean;
  visitorId?: string;
  ipHash?: string;
  countryCode?: string;
  userCity?: string;
  userRegion?: string;
  deviceType?: string;
}): Promise<void> {
  const sb = getSupabaseConfig();
  if (!sb.configured || Date.now() < (g.__taGearTableMissingUntil || 0)) return;

  try {
    await fetch(`${sb.url}/rest/v1/affiliate_product_clicks`, {
      method: "POST",
      headers: buildSupabaseHeaders(sb.key, true),
      body: JSON.stringify({
        product_slug: input.productSlug.slice(0, 100),
        merchant: input.merchant.slice(0, 40),
        category: input.category.slice(0, 40),
        placement: input.placement.slice(0, 40),
        context_dest: input.contextDest.slice(0, 40),
        region_slug: (input.regionSlug || "").slice(0, 40),
        province_slug: (input.provinceSlug || "").slice(0, 60),
        lang: input.lang.slice(0, 10),
        target_url: input.targetUrl.slice(0, 500),
        is_dynamic_fallback: Boolean(input.isDynamicFallback),
        visitor_id: (input.visitorId || "").slice(0, 64),
        ip_hash: (input.ipHash || "").slice(0, 64),
        country_code: (input.countryCode || "").slice(0, 12),
        user_city: (input.userCity || "").slice(0, 80),
        user_region: (input.userRegion || "").slice(0, 64),
        device_type: (input.deviceType || "").slice(0, 20),
      }),
      signal: AbortSignal.timeout(2000),
    });

    if (!input.isDynamicFallback) {
      await fetch(`${sb.url}/rest/v1/rpc/increment_gear_click`, {
        method: "POST",
        headers: buildSupabaseHeaders(sb.key, true),
        body: JSON.stringify({ p_slug: input.productSlug }),
        signal: AbortSignal.timeout(2000),
      });
    }
  } catch {
    // Non-blocking telemetry
  }
}
