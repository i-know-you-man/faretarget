export interface EmailSubscriberInput {
  email: string;
  lang: "th" | "en";
  sourcePath: string;
  visitorId?: string;
  ipHash?: string;
  countryCode?: string;
  userCity?: string;
  deviceType?: string;
}

export interface EmailSubscriberRecord extends EmailSubscriberInput {
  emailDomain: string;
  status: "active" | "unsubscribed";
  subscribeCount: number;
  createdAt: string;
  updatedAt: string;
}

const g = globalThis as unknown as {
  __taLocalSubscribers?: Map<string, EmailSubscriberRecord>;
};

const localSubscribers = (g.__taLocalSubscribers ??= new Map());

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "10minutemail.com",
  "10minutemail.net",
  "burnermail.io",
  "dispostable.com",
  "dropmail.me",
  "emailondeck.com",
  "fakeinbox.com",
  "getairmail.com",
  "getnada.com",
  "guerrillamail.biz",
  "guerrillamail.com",
  "guerrillamail.de",
  "guerrillamail.info",
  "guerrillamail.net",
  "guerrillamail.org",
  "harakirimail.com",
  "inboxbear.com",
  "maildrop.cc",
  "mailinator.com",
  "mailinator.net",
  "mailnesia.com",
  "mintemail.com",
  "moakt.com",
  "mohmal.com",
  "mytemp.email",
  "sharklasers.com",
  "spamgourmet.com",
  "temp-mail.io",
  "temp-mail.org",
  "tempail.com",
  "tempmail.com",
  "tempmail.net",
  "tempmailo.com",
  "throwawaymail.com",
  "trashmail.com",
  "trashmail.de",
  "trashmail.net",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
]);

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ""
  ).trim();
  return { url, key, configured: Boolean(url && key) };
}

function buildHeaders(apiKey: string, json = false): Record<string, string> {
  const headers: Record<string, string> = { apikey: apiKey };
  if (apiKey.startsWith("eyJ") && apiKey.split(".").length === 3) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  if (json) {
    headers["Content-Type"] = "application/json";
  }
  return headers;
}

export function normalizeAndValidateEmail(raw: string): {
  valid: boolean;
  email: string;
  domain: string;
  reason?: "format" | "disposable";
} {
  const email = String(raw || "").trim().toLowerCase();
  if (!email || email.length > 254 || email.includes("..")) {
    return { valid: false, email: "", domain: "", reason: "format" };
  }

  const parts = email.split("@");
  if (parts.length !== 2) {
    return { valid: false, email: "", domain: "", reason: "format" };
  }
  const [localPart, domain] = parts;
  if (
    !localPart ||
    localPart.length > 64 ||
    !domain ||
    domain.length > 253 ||
    domain.startsWith("-") ||
    domain.endsWith("-")
  ) {
    return { valid: false, email: "", domain: "", reason: "format" };
  }

  const emailRegex = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;
  const tld = domain.split(".").pop() || "";
  if (!emailRegex.test(email) || tld.length < 2) {
    return { valid: false, email: "", domain: "", reason: "format" };
  }

  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    return { valid: false, email, domain, reason: "disposable" };
  }

  return { valid: true, email, domain };
}

/**
 * Global anti-spam guard across Cloudflare Worker isolates using Supabase `ip_hash`.
 * Counts new subscriber rows from the same hashed IP within the last hour.
 */
export async function countRecentSubscriptionsByIpHash(
  ipHash: string,
  windowMs = 60 * 60 * 1000
): Promise<number> {
  const cleanHash = (ipHash || "").trim();
  if (!cleanHash) return 0;

  const cutoffMs = Date.now() - windowMs;
  let localCount = 0;
  for (const rec of localSubscribers.values()) {
    if (rec.ipHash === cleanHash && Date.parse(rec.createdAt) >= cutoffMs) {
      localCount += 1;
    }
  }

  const sb = getSupabaseConfig();
  if (!sb.configured) return localCount;

  try {
    const cutoffIso = new Date(cutoffMs).toISOString();
    const resp = await fetch(
      `${sb.url}/rest/v1/email_subscribers?ip_hash=eq.${encodeURIComponent(cleanHash)}&created_at=gte.${encodeURIComponent(cutoffIso)}&select=id&limit=10`,
      { headers: buildHeaders(sb.key) }
    );
    if (!resp.ok) return localCount;
    const rows = (await resp.json()) as Array<{ id: string }>;
    return Math.max(localCount, Array.isArray(rows) ? rows.length : 0);
  } catch {
    return localCount;
  }
}

export async function saveEmailSubscriber(input: EmailSubscriberInput): Promise<{
  ok: boolean;
  alreadySubscribed: boolean;
  persistedToSupabase: boolean;
  errorMessage?: string;
}> {
  const nowIso = new Date().toISOString();
  const domain = input.email.split("@")[1] || "";

  const existingLocal = localSubscribers.get(input.email);
  localSubscribers.set(input.email, {
    ...input,
    emailDomain: domain,
    status: "active",
    subscribeCount: (existingLocal?.subscribeCount || 0) + 1,
    createdAt: existingLocal?.createdAt || nowIso,
    updatedAt: nowIso,
  });

  if (localSubscribers.size > 2000) {
    const firstKey = localSubscribers.keys().next().value;
    if (firstKey) localSubscribers.delete(firstKey);
  }

  const sb = getSupabaseConfig();
  if (!sb.configured) {
    return {
      ok: true,
      alreadySubscribed: Boolean(existingLocal),
      persistedToSupabase: false,
    };
  }

  try {
    const existingResp = await fetch(
      `${sb.url}/rest/v1/email_subscribers?email=eq.${encodeURIComponent(input.email)}&select=id,subscribe_count&limit=1`,
      { headers: buildHeaders(sb.key) }
    );

    if (!existingResp.ok) {
      const errText = await existingResp.text().catch(() => "");
      return {
        ok: false,
        alreadySubscribed: false,
        persistedToSupabase: false,
        errorMessage: `Supabase check failed (${existingResp.status}): ${errText.slice(0, 120)}`,
      };
    }

    const existingRows = (await existingResp.json()) as Array<{
      id: string;
      subscribe_count?: number;
    }>;

    if (Array.isArray(existingRows) && existingRows.length > 0) {
      const row = existingRows[0];
      const nextCount = Number(row.subscribe_count || 1) + 1;
      const patchResp = await fetch(
        `${sb.url}/rest/v1/email_subscribers?id=eq.${encodeURIComponent(row.id)}`,
        {
          method: "PATCH",
          headers: { ...buildHeaders(sb.key, true), Prefer: "return=minimal" },
          body: JSON.stringify({
            status: "active",
            lang: input.lang,
            source_path: input.sourcePath.slice(0, 180),
            subscribe_count: nextCount,
            updated_at: nowIso,
          }),
        }
      );

      if (!patchResp.ok) {
        return {
          ok: false,
          alreadySubscribed: true,
          persistedToSupabase: false,
          errorMessage: `Supabase update failed (${patchResp.status})`,
        };
      }

      return { ok: true, alreadySubscribed: true, persistedToSupabase: true };
    }

    const insertResp = await fetch(`${sb.url}/rest/v1/email_subscribers`, {
      method: "POST",
      headers: { ...buildHeaders(sb.key, true), Prefer: "return=minimal" },
      body: JSON.stringify({
        email: input.email,
        email_domain: domain,
        status: "active",
        lang: input.lang,
        source_path: input.sourcePath.slice(0, 180),
        visitor_id: (input.visitorId || "").slice(0, 64),
        ip_hash: (input.ipHash || "").slice(0, 64),
        country_code: (input.countryCode || "").slice(0, 8),
        user_city: (input.userCity || "").slice(0, 80),
        device_type: (input.deviceType || "").slice(0, 24),
        subscribe_count: 1,
      }),
    });

    if (!insertResp.ok) {
      const errText = await insertResp.text().catch(() => "");
      return {
        ok: false,
        alreadySubscribed: false,
        persistedToSupabase: false,
        errorMessage: `Supabase insert failed (${insertResp.status}): ${errText.slice(0, 120)}`,
      };
    }

    return { ok: true, alreadySubscribed: false, persistedToSupabase: true };
  } catch (err) {
    return {
      ok: false,
      alreadySubscribed: false,
      persistedToSupabase: false,
      errorMessage: err instanceof Error ? err.message : "Supabase connection error",
    };
  }
}
