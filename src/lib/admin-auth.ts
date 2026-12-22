import type { NextRequest } from "next/server";

export const ADMIN_COOKIE_NAME = "ft_admin_session";
const LOCAL_DEV_FALLBACK_KEY = "faretarget-local-admin";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function isLocalhostHost(hostHeader: string | null): boolean {
  const host = (hostHeader || "").toLowerCase().split(":")[0];
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
}

export function isHttpsRequest(req: NextRequest): boolean {
  const forwardedProto = (req.headers.get("x-forwarded-proto") || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  if (forwardedProto) {
    return forwardedProto === "https";
  }
  return req.nextUrl.protocol === "https:";
}

export async function createAdminSessionCookieForRequest(
  req: NextRequest
): Promise<string | null> {
  const { secret } = getEffectiveAdminSecret(req);
  if (!secret) return null;
  const expStr = String(Date.now() + SESSION_TTL_MS);
  const sigHex = await hmacHex(secret, `ft-admin:${expStr}`);
  return `${expStr}.${sigHex}`;
}

function getEffectiveAdminSecret(req: NextRequest): {
  secret: string;
  usingLocalFallback: boolean;
} {
  const envSecret = (process.env.ADMIN_API_SECRET || "").trim();
  if (envSecret) {
    return { secret: envSecret, usingLocalFallback: false };
  }
  if (isLocalhostHost(req.headers.get("host"))) {
    return { secret: LOCAL_DEV_FALLBACK_KEY, usingLocalFallback: true };
  }
  return { secret: "", usingLocalFallback: false };
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function verifyAdminRequest(req: NextRequest): Promise<{
  ok: boolean;
  usingLocalFallback: boolean;
  reason?: string;
}> {
  const { secret, usingLocalFallback } = getEffectiveAdminSecret(req);
  if (!secret) {
    return {
      ok: false,
      usingLocalFallback: false,
      reason: "ADMIN_API_SECRET is not configured on this host.",
    };
  }

  // 1. Direct secret header (used by Phase 2 AI/n8n scripts)
  const headerSecret = (req.headers.get("x-admin-secret") || "").trim();
  const authHeader = (req.headers.get("authorization") || "").trim();
  const bearerSecret = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";

  const directCandidate = headerSecret || bearerSecret;
  if (directCandidate && timingSafeEqualStr(directCandidate, secret)) {
    return { ok: true, usingLocalFallback };
  }

  // 2. Signed HTTP-only browser session cookie
  const rawCookie = req.cookies.get(ADMIN_COOKIE_NAME)?.value || "";
  const dotIdx = rawCookie.indexOf(".");
  if (dotIdx > 0) {
    const expStr = rawCookie.slice(0, dotIdx);
    const sigHex = rawCookie.slice(dotIdx + 1);
    const expMs = Number(expStr);
    if (Number.isFinite(expMs) && expMs > Date.now() && /^[a-f0-9]{64}$/i.test(sigHex)) {
      const expected = await hmacHex(secret, `ft-admin:${expStr}`);
      if (timingSafeEqualStr(sigHex.toLowerCase(), expected.toLowerCase())) {
        return { ok: true, usingLocalFallback };
      }
    }
  }

  return { ok: false, usingLocalFallback, reason: "Unauthorized" };
}

export async function verifyPassphraseAndCreateCookie(
  passphrase: string,
  req: NextRequest
): Promise<{
  ok: boolean;
  cookieValue?: string;
  usingLocalFallback: boolean;
  error?: string;
}> {
  const { secret, usingLocalFallback } = getEffectiveAdminSecret(req);
  if (!secret) {
    return {
      ok: false,
      usingLocalFallback: false,
      error: "ADMIN_API_SECRET is not configured on production.",
    };
  }

  if (!timingSafeEqualStr((passphrase || "").trim(), secret)) {
    return {
      ok: false,
      usingLocalFallback,
      error: "รหัสผ่านไม่ถูกต้อง (Invalid Admin Secret)",
    };
  }

  const expStr = String(Date.now() + SESSION_TTL_MS);
  const sigHex = await hmacHex(secret, `ft-admin:${expStr}`);
  return {
    ok: true,
    cookieValue: `${expStr}.${sigHex}`,
    usingLocalFallback,
  };
}
