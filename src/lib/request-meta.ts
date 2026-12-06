import type { NextRequest } from "next/server";

function safeDecodeHeader(raw: string | null, maxLen: number): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  try {
    return decodeURIComponent(trimmed).slice(0, maxLen);
  } catch {
    return trimmed.slice(0, maxLen);
  }
}

/** Extract client IP from Cloudflare or proxy headers. */
export function getClientIp(req: NextRequest): string {
  return (
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local"
  );
}

/** Extract ISO country code injected by Cloudflare Edge (`cf-ipcountry`). */
export function getClientCountry(req: NextRequest): string {
  const cc = (req.headers.get("cf-ipcountry") || "").trim().toUpperCase();
  return cc && cc !== "XX" ? cc.slice(0, 8) : "";
}

/** Extract approximate city name injected by Cloudflare Edge (`cf-ipcity`). */
export function getClientCity(req: NextRequest): string {
  return safeDecodeHeader(req.headers.get("cf-ipcity"), 80);
}

/** Extract region/province injected by Cloudflare Edge (`cf-region` or `cf-region-code`). */
export function getClientRegion(req: NextRequest): string {
  return safeDecodeHeader(
    req.headers.get("cf-region") || req.headers.get("cf-region-code"),
    64
  );
}

/** Classify caller device type from User-Agent without storing PII. */
export function getDeviceType(req: NextRequest): "mobile" | "tablet" | "desktop" | "bot" {
  const ua = (req.headers.get("user-agent") || "").toLowerCase();
  if (!ua) return "desktop";
  if (/bot|crawl|spider|slurp|lighthouse/i.test(ua)) return "bot";
  if (/ipad|tablet|playbook|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) {
    return "tablet";
  }
  if (/mobi|iphone|ipod|android.*mobile|windows phone/i.test(ua)) {
    return "mobile";
  }
  return "desktop";
}

/** Read persistent anonymous visitor ID from `ft_vid` cookie when present. */
export function getVisitorIdFromCookie(req: NextRequest): string {
  const val = (req.cookies.get("ft_vid")?.value || "").trim();
  return /^[a-zA-Z0-9_-]{8,64}$/.test(val) ? val : "";
}

/**
 * Produce a one-way salted SHA-256 hex digest of the caller IP.
 * Allows detecting repeated visits/bots from the same network without storing raw IP PII.
 */
export async function getClientIpHash(req: NextRequest): Promise<string> {
  const ip = getClientIp(req).trim();
  if (!ip) return "";
  const salt = (
    process.env.ANALYTICS_HASH_SALT ||
    process.env.ADMIN_API_SECRET ||
    "faretarget-ip-salt-v1"
  ).trim();
  const data = new TextEncoder().encode(`${salt}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Collect all privacy-safe request telemetry fields in one call. */
export async function collectRequestTelemetry(
  req: NextRequest,
  bodyVisitorId?: string
): Promise<{
  ip: string;
  ipHash: string;
  countryCode: string;
  userCity: string;
  userRegion: string;
  deviceType: "mobile" | "tablet" | "desktop" | "bot";
  visitorId: string;
}> {
  const ip = getClientIp(req);
  const ipHash = await getClientIpHash(req);
  const rawVid = (bodyVisitorId || "").trim();
  const visitorId = /^[a-zA-Z0-9_-]{8,64}$/.test(rawVid)
    ? rawVid
    : getVisitorIdFromCookie(req);

  return {
    ip,
    ipHash,
    countryCode: getClientCountry(req),
    userCity: getClientCity(req),
    userRegion: getClientRegion(req),
    deviceType: getDeviceType(req),
    visitorId,
  };
}
