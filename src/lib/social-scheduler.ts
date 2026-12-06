import {
  type FacebookContentPillar,
  generateDailyFacebookPostDraft,
  listSocialQueueItems,
  publishToFacebookPageWithFirstComment,
  quickScanLowestPriceForDest,
  saveSocialQueueItem,
  type SocialPostQueueItem,
} from "@/lib/facebook-social";
import { type RouteRegion, SEO_ROUTE_GUIDES } from "@/lib/seo-routes";

export type SchedulerPillar =
  | "daily_deal"
  | "split_hack"
  | "airport_compare"
  | "long_haul_deal"
  | "weekend_escape";

export interface SocialScheduleRule {
  id: string;
  label: string;
  enabled: boolean;
  /** -1 = Everyday, 0 = Sunday .. 6 = Saturday (Asia/Bangkok) */
  day_of_week: number;
  /** 24-hour HH:MM in Asia/Bangkok */
  post_time: string;
  pillar: SchedulerPillar;
  origin: string;
  /** Empty string "" = Auto-pick non-repeating popular route */
  dest: string;
  cooldown_days: number;
  auto_publish: boolean;
  last_run_date: string | null;
  last_run_at: string | null;
  last_status: string;
  last_post_id: string;
  last_error: string;
  created_at: string;
  updated_at: string;
}

export interface BangkokClockNow {
  dateIso: string;
  dayOfWeek: number;
  hhmm: string;
  minutesOfDay: number;
}

const g = globalThis as unknown as {
  __taScheduleRules?: SocialScheduleRule[];
};
const localScheduleRules = (g.__taScheduleRules ??= []);

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ""
  ).trim();
  return { url, key, configured: Boolean(url && key) };
}

function sbHeaders(apiKey: string, json = false): Record<string, string> {
  const headers: Record<string, string> = { apikey: apiKey };
  if (apiKey.startsWith("eyJ") && apiKey.split(".").length === 3) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  if (json) headers["Content-Type"] = "application/json";
  return headers;
}

export function getBangkokClockNow(now = new Date()): BangkokClockNow {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = p.value;
  }

  const year = map.year || "2026";
  const month = map.month || "01";
  const day = map.day || "01";
  const hourNum = Number(map.hour === "24" ? "0" : map.hour || "0");
  const minuteNum = Number(map.minute || "0");
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  const hh = String(hourNum).padStart(2, "0");
  const mm = String(minuteNum).padStart(2, "0");

  return {
    dateIso: `${year}-${month}-${day}`,
    dayOfWeek: weekdayMap[map.weekday || "Mon"] ?? 1,
    hhmm: `${hh}:${mm}`,
    minutesOfDay: hourNum * 60 + minuteNum,
  };
}

export function parseHhMmToMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

export function normalizeHhMm(hhmm: string): string {
  const mins = parseHhMmToMinutes(hhmm);
  if (mins === null) return "09:00";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function isTableMissingError(status: number, errTxt: string): boolean {
  return (
    status === 404 ||
    errTxt.includes("PGRST205") ||
    errTxt.includes("Could not find the table") ||
    (errTxt.includes("relation") && errTxt.includes("does not exist"))
  );
}

export async function listScheduleRules(): Promise<{
  rules: SocialScheduleRule[];
  tableMissing: boolean;
}> {
  const sb = getSupabaseConfig();
  if (sb.configured) {
    try {
      const resp = await fetch(
        `${sb.url}/rest/v1/social_schedule_rules?select=*&order=day_of_week.asc,post_time.asc`,
        { headers: sbHeaders(sb.key) }
      );
      if (resp.ok) {
        const rows = (await resp.json()) as SocialScheduleRule[];
        return { rules: Array.isArray(rows) ? rows : [], tableMissing: false };
      }
      const errTxt = await resp.text();
      if (isTableMissingError(resp.status, errTxt)) {
        return { rules: [...localScheduleRules], tableMissing: true };
      }
    } catch {
      // Fallback below
    }
  }
  return { rules: [...localScheduleRules], tableMissing: false };
}

export async function upsertScheduleRule(input: {
  id?: string;
  label?: string;
  enabled?: boolean;
  day_of_week?: number;
  post_time?: string;
  pillar?: FacebookContentPillar;
  origin?: string;
  dest?: string;
  cooldown_days?: number;
  auto_publish?: boolean;
  last_run_date?: string | null;
  last_run_at?: string | null;
  last_status?: string;
  last_post_id?: string;
  last_error?: string;
}): Promise<{ rule: SocialScheduleRule; tableMissing: boolean }> {
  const nowIso = new Date().toISOString();
  const existingList = await listScheduleRules();
  const existing = input.id ? existingList.rules.find((r) => r.id === input.id) : undefined;

  const dayRaw = input.day_of_week ?? existing?.day_of_week ?? -1;
  const dayOfWeek = Math.max(-1, Math.min(6, Math.trunc(Number(dayRaw))));
  const pillarRaw = input.pillar ?? existing?.pillar ?? "daily_deal";
  const allowedPillars: SchedulerPillar[] = [
    "daily_deal",
    "split_hack",
    "airport_compare",
    "long_haul_deal",
    "weekend_escape",
  ];
  const pillar: SchedulerPillar = allowedPillars.includes(pillarRaw as SchedulerPillar)
    ? (pillarRaw as SchedulerPillar)
    : "daily_deal";

  const rule: SocialScheduleRule = {
    id: input.id || existing?.id || crypto.randomUUID(),
    label: (input.label ?? existing?.label ?? "").trim(),
    enabled: input.enabled ?? existing?.enabled ?? true,
    day_of_week: Number.isFinite(dayOfWeek) ? dayOfWeek : -1,
    post_time: normalizeHhMm(input.post_time ?? existing?.post_time ?? "09:00"),
    pillar,
    origin: (input.origin ?? existing?.origin ?? "BKK,DMK").trim().toUpperCase() || "BKK,DMK",
    dest: (input.dest ?? existing?.dest ?? "").trim().toUpperCase(),
    cooldown_days: Math.max(0, Math.min(60, Math.trunc(Number(input.cooldown_days ?? existing?.cooldown_days ?? 7)))),
    auto_publish: input.auto_publish ?? existing?.auto_publish ?? true,
    last_run_date: input.last_run_date !== undefined ? input.last_run_date : (existing?.last_run_date ?? null),
    last_run_at: input.last_run_at !== undefined ? input.last_run_at : (existing?.last_run_at ?? null),
    last_status: input.last_status ?? existing?.last_status ?? "",
    last_post_id: input.last_post_id ?? existing?.last_post_id ?? "",
    last_error: input.last_error ?? existing?.last_error ?? "",
    created_at: existing?.created_at || nowIso,
    updated_at: nowIso,
  };

  const idx = localScheduleRules.findIndex((r) => r.id === rule.id);
  if (idx >= 0) localScheduleRules[idx] = rule;
  else localScheduleRules.push(rule);

  const sb = getSupabaseConfig();
  if (sb.configured) {
    try {
      const resp = await fetch(`${sb.url}/rest/v1/social_schedule_rules`, {
        method: "POST",
        headers: {
          ...sbHeaders(sb.key, true),
          Prefer: "resolution=merge-duplicates,return=representation",
        },
        body: JSON.stringify(rule),
      });
      if (resp.ok) {
        const savedRows = (await resp.json()) as SocialScheduleRule[];
        if (Array.isArray(savedRows) && savedRows[0]) {
          return { rule: savedRows[0], tableMissing: false };
        }
      } else {
        const errTxt = await resp.text();
        if (isTableMissingError(resp.status, errTxt)) {
          return { rule, tableMissing: true };
        }
      }
    } catch {
      // Fallback
    }
  }

  return { rule, tableMissing: existingList.tableMissing };
}

export async function deleteScheduleRule(id: string): Promise<{ deleted: boolean; tableMissing: boolean }> {
  const idx = localScheduleRules.findIndex((r) => r.id === id);
  if (idx >= 0) localScheduleRules.splice(idx, 1);

  const sb = getSupabaseConfig();
  if (sb.configured) {
    try {
      const resp = await fetch(
        `${sb.url}/rest/v1/social_schedule_rules?id=eq.${encodeURIComponent(id)}`,
        {
          method: "DELETE",
          headers: sbHeaders(sb.key),
        }
      );
      if (resp.ok) return { deleted: true, tableMissing: false };
      const errTxt = await resp.text();
      if (isTableMissingError(resp.status, errTxt)) {
        return { deleted: true, tableMissing: true };
      }
    } catch {
      // Fallback
    }
  }
  return { deleted: true, tableMissing: false };
}

interface SchedulerRouteCandidate {
  destCode: string;
  slug?: string;
  region: RouteRegion;
  benchmarkPrice: number;
  aliases: string[];
}

const REGION_ROTATION_ORDER: RouteRegion[] = [
  "domestic_th",
  "popular_asia",
  "china",
  "europe",
  "americas_other",
];

const DEST_ALIASES: Record<string, string[]> = {
  METRO_TYO: ["METRO_TYO", "NRT", "HND"],
  METRO_OSA: ["METRO_OSA", "KIX", "ITM"],
  COUNTRY_KR: ["COUNTRY_KR", "ICN", "GMP", "PUS", "CJU"],
  COUNTRY_TW: ["COUNTRY_TW", "TPE", "TSA", "KHH"],
  COUNTRY_FR: ["COUNTRY_FR", "CDG", "ORY"],
  COUNTRY_VN: ["COUNTRY_VN", "DAD", "HAN", "SGN", "PQC"],
};

function buildSchedulerRoutePool(): SchedulerRouteCandidate[] {
  return SEO_ROUTE_GUIDES.map((g) => ({
    destCode: g.destCode.toUpperCase(),
    slug: g.slug,
    region: g.region || "popular_asia",
    benchmarkPrice: g.benchmarkPrice || g.avgRoundTripThb || 15000,
    aliases: DEST_ALIASES[g.destCode.toUpperCase()] || [g.destCode.toUpperCase()],
  }));
}

function getCandidateLastSeenMs(
  candidate: SchedulerRouteCandidate,
  lastSeenMap: Map<string, number>
): number {
  let latest = 0;
  for (const code of candidate.aliases) {
    const ts = lastSeenMap.get(code) ?? 0;
    if (ts > latest) latest = ts;
  }
  return latest;
}

function isCandidateInSet(candidate: SchedulerRouteCandidate, destSet: Set<string>): boolean {
  return candidate.aliases.some((code) => destSet.has(code));
}

function getTargetRegionOrder(
  pillar: SchedulerPillar | undefined,
  todayCount: number,
  tickIndex: number,
  lastRegionToday?: RouteRegion
): RouteRegion[] {
  let ordered: RouteRegion[];
  if (pillar === "long_haul_deal") {
    const longHaul: RouteRegion[] = ["europe", "americas_other"];
    const offset = (todayCount + tickIndex) % longHaul.length;
    ordered = [...longHaul.slice(offset), ...longHaul.slice(0, offset), "china", "popular_asia", "domestic_th"];
  } else if (pillar === "weekend_escape") {
    const shortHaul: RouteRegion[] = ["domestic_th", "popular_asia"];
    const offset = (todayCount + tickIndex) % shortHaul.length;
    ordered = [...shortHaul.slice(offset), ...shortHaul.slice(0, offset), "china", "europe", "americas_other"];
  } else {
    const offset = (todayCount + tickIndex) % REGION_ROTATION_ORDER.length;
    ordered = [...REGION_ROTATION_ORDER.slice(offset), ...REGION_ROTATION_ORDER.slice(0, offset)];
  }

  if (lastRegionToday && ordered[0] === lastRegionToday && ordered.length > 1) {
    return [...ordered.filter((r) => r !== lastRegionToday), lastRegionToday];
  }
  return ordered;
}

/**
 * Picks a route destination with:
 * 1. Same-Day Destination Lock (never repeats a `dest` posted/created today in Asia/Bangkok)
 * 2. Multi-Region Rotation (`popular_asia`, `europe`, `americas`, `other`)
 * 3. True Deal Selection (scans up to 3 candidates from the target region and picks the best price/benchmark ratio)
 */
export async function pickNonRepeatingRouteGuide(
  cooldownDays = 7,
  extraExcludeDests: string[] = [],
  options?: {
    pillar?: SchedulerPillar;
    origin?: string;
    tickIndex?: number;
  }
): Promise<{ destCode: string; slug?: string; region: RouteRegion; benchmarkPrice: number }> {
  const recentQueue = await listSocialQueueItems(80);
  const cutoffMs = Date.now() - Math.max(0, cooldownDays) * 86_400_000;
  const todayBangkokIso = getBangkokClockNow().dateIso;

  const recentDestLastSeen = new Map<string, number>();
  const sameDayDests = new Set<string>(
    extraExcludeDests.map((d) => d.trim().toUpperCase()).filter(Boolean)
  );
  let todayPostCount = 0;

  for (const item of recentQueue) {
    const dest = (item.dest || "").trim().toUpperCase();
    if (!dest) continue;
    const ts = Date.parse(item.published_at || item.created_at || "");
    if (!Number.isFinite(ts)) continue;

    const itemBangkokDate = getBangkokClockNow(new Date(ts)).dateIso;
    if (itemBangkokDate === todayBangkokIso) {
      sameDayDests.add(dest);
      todayPostCount += 1;
    }

    const prev = recentDestLastSeen.get(dest) ?? 0;
    if (ts > prev) recentDestLastSeen.set(dest, ts);
  }

  const cooldownDests = new Set<string>();
  for (const [dest, lastMs] of recentDestLastSeen.entries()) {
    if (lastMs >= cutoffMs) {
      cooldownDests.add(dest);
    }
  }

  const pool = buildSchedulerRoutePool();
  const latestTodayItem = recentQueue.find((item) => {
    const ts = Date.parse(item.published_at || item.created_at || "");
    return Number.isFinite(ts) && getBangkokClockNow(new Date(ts)).dateIso === todayBangkokIso;
  });
  const lastDestToday = (latestTodayItem?.dest || "").trim().toUpperCase();
  const lastRegionToday = lastDestToday
    ? pool.find((c) => c.aliases.includes(lastDestToday))?.region
    : undefined;

  const regionOrder = getTargetRegionOrder(
    options?.pillar,
    todayPostCount,
    options?.tickIndex ?? 0,
    lastRegionToday
  );

  let selectedCandidates: SchedulerRouteCandidate[] = [];
  for (const region of regionOrder) {
    const regionPool = pool.filter((c) => c.region === region && !isCandidateInSet(c, sameDayDests));
    if (regionPool.length === 0) continue;

    const freshInRegion = regionPool.filter((c) => !isCandidateInSet(c, cooldownDests));
    if (freshInRegion.length > 0) {
      selectedCandidates = freshInRegion;
    } else {
      selectedCandidates = [...regionPool].sort(
        (a, b) => getCandidateLastSeenMs(a, recentDestLastSeen) - getCandidateLastSeenMs(b, recentDestLastSeen)
      );
    }
    break;
  }

  if (selectedCandidates.length === 0) {
    const fallbackPool = pool.filter((c) => !isCandidateInSet(c, sameDayDests));
    selectedCandidates = fallbackPool.length > 0 ? fallbackPool : pool;
  }

  // Rotate starting offset smoothly so different candidates get evaluated across ticks
  const startOffset = (Math.floor(Date.now() / 3_600_000) + recentQueue.length) % selectedCandidates.length;
  const ordered = [
    ...selectedCandidates.slice(startOffset),
    ...selectedCandidates.slice(0, startOffset),
  ];
  const top3 = ordered.slice(0, 3);

  if (top3.length <= 1) {
    const only = top3[0] || pool[0];
    return {
      destCode: only.destCode,
      slug: only.slug,
      region: only.region,
      benchmarkPrice: only.benchmarkPrice,
    };
  }

  // True Deal Selection: lightweight parallel scan of up to 3 candidates
  const scanned = await Promise.all(
    top3.map(async (candidate) => {
      try {
        const minPrice = await quickScanLowestPriceForDest({
          origin: options?.origin || "BKK,DMK",
          dest: candidate.destCode,
        });
        const ratio = minPrice && candidate.benchmarkPrice > 0 ? minPrice / candidate.benchmarkPrice : 999;
        return { candidate, minPrice, ratio };
      } catch {
        return { candidate, minPrice: null, ratio: 999 };
      }
    })
  );

  scanned.sort((a, b) => a.ratio - b.ratio);
  const winner = scanned[0]?.candidate || top3[0];
  return {
    destCode: winner.destCode,
    slug: winner.slug,
    region: winner.region,
    benchmarkPrice: winner.benchmarkPrice,
  };
}

export interface ScheduleTickExecution {
  ruleId: string;
  label: string;
  postTime: string;
  pillar: string;
  dest: string;
  status: "published" | "draft_only" | "error";
  postId?: string;
  error?: string;
  queueItem?: SocialPostQueueItem;
}

export async function runScheduleTick(options: {
  siteBaseUrl: string;
  forceRuleId?: string;
  dryRun?: boolean;
  windowMinutes?: number;
}): Promise<{
  bangkokNow: BangkokClockNow;
  tableMissing: boolean;
  totalRules: number;
  dueRulesCount: number;
  executed: ScheduleTickExecution[];
}> {
  const clock = getBangkokClockNow();
  const windowMinutes = Math.max(10, Math.min(180, options.windowMinutes ?? 59));
  const { rules, tableMissing } = await listScheduleRules();

  const dueRules = rules.filter((rule) => {
    if (options.forceRuleId) return rule.id === options.forceRuleId;
    if (!rule.enabled) return false;
    if (rule.day_of_week !== -1 && rule.day_of_week !== clock.dayOfWeek) return false;
    if (rule.last_run_date === clock.dateIso) return false;

    const ruleMins = parseHhMmToMinutes(rule.post_time);
    if (ruleMins === null) return false;
    const diff = clock.minutesOfDay - ruleMins;
    return diff >= 0 && diff <= windowMinutes;
  });

  const executed: ScheduleTickExecution[] = [];
  const usedDestsThisTick: string[] = [];

  for (let tickIdx = 0; tickIdx < dueRules.length; tickIdx += 1) {
    const rule = dueRules[tickIdx];
    let chosenDest = rule.dest.trim().toUpperCase();
    let chosenSlug: string | undefined;
    let chosenBenchmark: number | undefined;

    if (!chosenDest) {
      const guide = await pickNonRepeatingRouteGuide(rule.cooldown_days, usedDestsThisTick, {
        pillar: rule.pillar,
        origin: rule.origin || "BKK,DMK",
        tickIndex: tickIdx,
      });
      chosenDest = guide.destCode;
      chosenSlug = guide.slug;
      chosenBenchmark = guide.benchmarkPrice;
    }
    usedDestsThisTick.push(chosenDest);
    const destAliases = DEST_ALIASES[chosenDest];
    if (destAliases) {
      usedDestsThisTick.push(...destAliases);
    }

    // Mark last_run_date immediately if not dryRun to prevent duplicate concurrent ticks
    if (!options.dryRun && !options.forceRuleId) {
      await upsertScheduleRule({
        id: rule.id,
        last_run_date: clock.dateIso,
        last_run_at: new Date().toISOString(),
        last_status: "running",
        last_error: "",
      });
    }

    try {
      let item = await generateDailyFacebookPostDraft({
        pillar: rule.pillar,
        routeSlug: chosenSlug,
        origin: rule.origin || "BKK,DMK",
        dest: chosenDest,
        siteBaseUrl: options.siteBaseUrl,
        benchmarkPrice: chosenBenchmark,
      });

      if (rule.auto_publish && !options.dryRun) {
        const pub = await publishToFacebookPageWithFirstComment({
          imageUrl: item.image_url,
          captionText: item.caption_text,
          firstCommentText: item.first_comment_text,
        });

        item = await saveSocialQueueItem({
          ...item,
          status: pub.published ? "published" : "failed",
          fb_page_id: pub.pageId || item.fb_page_id,
          fb_post_id: pub.postId || "",
          fb_comment_id: pub.commentId || "",
          error_message: pub.error || "",
          published_at: pub.published ? new Date().toISOString() : null,
          updated_at: new Date().toISOString(),
        });

        await upsertScheduleRule({
          id: rule.id,
          last_run_date: clock.dateIso,
          last_run_at: new Date().toISOString(),
          last_status: pub.published ? "published" : "error",
          last_post_id: pub.postId || "",
          last_error: pub.error || "",
        });

        executed.push({
          ruleId: rule.id,
          label: rule.label || `${rule.pillar} (${rule.post_time})`,
          postTime: rule.post_time,
          pillar: rule.pillar,
          dest: item.dest,
          status: pub.published ? "published" : "error",
          postId: pub.postId,
          error: pub.error,
          queueItem: item,
        });
      } else {
        await upsertScheduleRule({
          id: rule.id,
          last_run_date: clock.dateIso,
          last_run_at: new Date().toISOString(),
          last_status: "draft_only",
          last_error: "",
        });

        executed.push({
          ruleId: rule.id,
          label: rule.label || `${rule.pillar} (${rule.post_time})`,
          postTime: rule.post_time,
          pillar: rule.pillar,
          dest: item.dest,
          status: "draft_only",
          queueItem: item,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Schedule execution failed";
      await upsertScheduleRule({
        id: rule.id,
        last_run_date: clock.dateIso,
        last_run_at: new Date().toISOString(),
        last_status: "error",
        last_error: msg,
      });

      executed.push({
        ruleId: rule.id,
        label: rule.label || `${rule.pillar} (${rule.post_time})`,
        postTime: rule.post_time,
        pillar: rule.pillar,
        dest: chosenDest,
        status: "error",
        error: msg,
      });
    }
  }

  return {
    bangkokNow: clock,
    tableMissing,
    totalRules: rules.length,
    dueRulesCount: dueRules.length,
    executed,
  };
}
