import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/cache";
import { collectRequestTelemetry } from "@/lib/request-meta";
import {
  countRecentSubscriptionsByIpHash,
  normalizeAndValidateEmail,
  normalizePreferredRegion,
  saveEmailSubscriber,
} from "@/lib/subscribe-store";

interface SubscribePayload {
  email?: string;
  lang?: string;
  locale?: string;
  preferred_region?: string;
  preferredRegion?: string;
  source_page?: string;
  sourcePage?: string;
  source_path?: string;
  sourcePath?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  visitorId?: string;
  company?: string; // Honeypot field
  openedAt?: number;
  turnstileToken?: string;
}

function isAllowedOrigin(req: NextRequest): boolean {
  const secFetchSite = (req.headers.get("sec-fetch-site") || "").trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    return false;
  }

  const reqHost = req.nextUrl.hostname.toLowerCase();
  const isLocal = reqHost === "localhost" || reqHost === "127.0.0.1";
  const rawSource = (req.headers.get("origin") || req.headers.get("referer") || "").trim();

  if (!rawSource) {
    return isLocal;
  }

  try {
    const parsed = new URL(rawSource);
    const origHost = parsed.hostname.toLowerCase();
    if (origHost === reqHost) return true;
    if (
      origHost === "localhost" ||
      origHost === "127.0.0.1" ||
      origHost === "faretarget.com" ||
      origHost === "www.faretarget.com" ||
      origHost.endsWith(".workers.dev")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function verifyTurnstileIfEnabled(token: string | undefined, ip: string): Promise<boolean> {
  const secret = (process.env.TURNSTILE_SECRET_KEY || "").trim();
  if (!secret) return true;
  if (!token) return false;
  try {
    const form = new URLSearchParams({ secret, response: token, remoteip: ip });
    const resp = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
    });
    const data = (await resp.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  if (!isAllowedOrigin(req)) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  }

  let body: SubscribePayload;
  try {
    body = (await req.json()) as SubscribePayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const lang: "th" | "en" | "de" =
    body.locale === "de" || body.lang === "de"
      ? "de"
      : body.locale === "en" || body.lang === "en"
        ? "en"
        : "th";

  // Layer 1a: Honeypot trap (bots filling hidden field get silent 200 without DB write)
  if (typeof body.company === "string" && body.company.trim().length > 0) {
    return NextResponse.json({ ok: true, status: "subscribed" });
  }

  // Layer 1b: Minimum dwell time since modal opened (reject instant script submits < 1.2s)
  const openedAt = Number(body.openedAt || 0);
  if (!Number.isFinite(openedAt) || openedAt <= 0 || Date.now() - openedAt < 1200) {
    return NextResponse.json(
      {
        error:
          lang === "th"
            ? "กรุณารอสักครู่แล้วลองกดส่งใหม่อีกครั้ง"
            : lang === "de"
              ? "Bitte kurz warten und erneut absenden."
              : "Please wait a moment and try submitting again.",
      },
      { status: 400 }
    );
  }

  const telemetry = await collectRequestTelemetry(req, body.visitorId);

  // Layer 2a: Edge isolate rate limit (max 5 submits / 10 min / IP)
  const rl = checkRateLimit(`subscribe:${telemetry.ip}`, 5, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error:
          lang === "th"
            ? `ส่งคำขอถี่เกินไป กรุณารอ ${rl.retryAfterSec} วินาทีแล้วลองใหม่`
            : lang === "de"
              ? `Zu viele Anfragen. Bitte in ${rl.retryAfterSec} Sekunden erneut versuchen.`
              : `Too many requests. Please try again in ${rl.retryAfterSec}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSec) },
      }
    );
  }

  // Optional Layer: Turnstile verification when TURNSTILE_SECRET_KEY is configured
  const turnstileOk = await verifyTurnstileIfEnabled(body.turnstileToken, telemetry.ip);
  if (!turnstileOk) {
    return NextResponse.json(
      {
        error:
          lang === "th"
            ? "การยืนยันความปลอดภัยไม่ผ่าน กรุณารีเฟรชหน้าเว็บแล้วลองใหม่"
            : lang === "de"
              ? "Sicherheitsprüfung fehlgeschlagen. Bitte Seite neu laden und erneut versuchen."
              : "Security verification failed. Please refresh and try again.",
      },
      { status: 403 }
    );
  }

  // Layer 3: Email validation + disposable email blocker
  const check = normalizeAndValidateEmail(body.email || "");
  if (!check.valid) {
    const msg =
      check.reason === "disposable"
        ? lang === "th"
          ? "กรุณาใช้อีเมลถาวรในการรับแจ้งเตือน (ไม่รองรับอีเมลชั่วคราว)"
          : lang === "de"
            ? "Bitte verwende eine reguläre E-Mail-Adresse (Wegwerf-Adressen werden nicht unterstützt)."
            : "Please use a permanent email address (disposable emails are not supported)."
        : lang === "th"
          ? "รูปแบบอีเมลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง"
          : lang === "de"
            ? "Bitte eine gültige E-Mail-Adresse eingeben."
            : "Please enter a valid email address.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  // Layer 2b: Cross-isolate global rate limit via hashed IP in Supabase (max 5 / hour)
  const recentIpSignups = await countRecentSubscriptionsByIpHash(telemetry.ipHash, 60 * 60 * 1000);
  if (recentIpSignups >= 5) {
    return NextResponse.json(
      {
        error:
          lang === "th"
            ? "มีการสมัครจากเครือข่ายนี้ครบโควตาชั่วคราวแล้ว กรุณาลองใหม่ภายหลัง"
            : lang === "de"
              ? "Zu viele Anmeldungen über dieses Netzwerk. Bitte später erneut versuchen."
              : "Too many signups from this network recently. Please try again later.",
      },
      { status: 429 }
    );
  }

  const rawPath = String(body.source_path || body.sourcePath || "/").trim();
  const safePath = rawPath.startsWith("/") ? rawPath.slice(0, 180) : "/";
  const preferredRegion = normalizePreferredRegion(
    body.preferred_region ?? body.preferredRegion
  );
  const rawSourcePage = String(body.source_page || body.sourcePage || "home")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");
  const sourcePage = (rawSourcePage || "home").slice(0, 48);

  const cleanUtm = (val: unknown): string | null => {
    if (typeof val !== "string") return null;
    const trimmed = val.trim().slice(0, 100);
    return trimmed || null;
  };

  const result = await saveEmailSubscriber({
    email: check.email,
    lang,
    locale: lang,
    preferredRegion,
    sourcePage,
    sourcePath: safePath,
    utmSource: cleanUtm(body.utm_source),
    utmMedium: cleanUtm(body.utm_medium),
    utmCampaign: cleanUtm(body.utm_campaign),
    visitorId: telemetry.visitorId,
    ipHash: telemetry.ipHash,
    countryCode: telemetry.countryCode,
    userCity: telemetry.userCity,
    deviceType: telemetry.deviceType,
  });

  if (!result.ok) {
    return NextResponse.json(
      {
        error:
          lang === "th"
            ? "ไม่สามารถบันทึกอีเมลได้ชั่วคราว กรุณาลองใหม่อีกครั้ง"
            : "Unable to save your subscription right now. Please try again.",
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    status: result.alreadySubscribed ? "updated" : "subscribed",
    alreadySubscribed: result.alreadySubscribed,
    preferred_region: preferredRegion,
  });
}
