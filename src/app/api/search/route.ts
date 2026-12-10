import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimit,
  getCachedValue,
  setCachedValue,
  withSingleflight,
} from "@/lib/cache";
import { getDefaultCurrencyFromCountry, normalizeCurrency } from "@/lib/currency";
import { saveSearchAndDeals } from "@/lib/deals-store";
import { runConcurrentFlightSearch } from "@/lib/flight-provider";
import { collectRequestTelemetry, getClientIp } from "@/lib/request-meta";
import { getServerCatalogBundle } from "@/lib/server-catalog";
import type {
  FlightResultItem,
  SearchRequestPayload,
  SearchResponsePayload,
} from "@/lib/types";
import { validateSearchRows } from "@/lib/validation";

const SEARCH_CACHE_TTL_MS = 15 * 60 * 1000;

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

function formatNowBkkTimestamp(): string {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  return fmt.format(now);
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const ip = getClientIp(req);

  const rl = checkRateLimit(`search:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `คำขอถี่เกินไป กรุณารอ ${rl.retryAfterSec} วินาทีแล้วลองใหม่อีกครั้ง`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSec) },
      }
    );
  }

  let body: SearchRequestPayload;
  try {
    body = (await req.json()) as SearchRequestPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const telemetry = await collectRequestTelemetry(req, body.visitorId);

  const turnstileOk = await verifyTurnstileIfEnabled(body.turnstileToken, ip);
  if (!turnstileOk) {
    return NextResponse.json(
      { error: "Bot verification failed. Please refresh and try again." },
      { status: 403 }
    );
  }

  const adults = Math.max(1, Math.min(9, Number(body.adults || 1)));
  const children = Math.max(0, Math.min(8, Number(body.children || 0)));
  const plusDays = ([0, 1, 2, 3].includes(Number(body.plusDays)) ? Number(body.plusDays) : 0) as
    | 0
    | 1
    | 2
    | 3;
  const tripType = body.tripType === "Round-trip" ? "Round-trip" : "One-way";
  const stopFilter = body.stopFilter || "Direct Flight Only (Nonstop)";
  const lang = body.lang === "en" ? "en" : body.lang === "de" ? "de" : "th";
  const currency =
    normalizeCurrency(body.currency) ||
    getDefaultCurrencyFromCountry(telemetry.countryCode, lang);

  const bundle = getServerCatalogBundle();
  const validation = validateSearchRows(
    body.rows || [],
    tripType,
    plusDays,
    bundle.macros,
    bundle.primaryHubs,
    bundle.airports
  );

  if (validation.errors.length > 0) {
    return NextResponse.json(
      {
        error:
          lang === "th"
            ? validation.errors[0].messageTh
            : validation.errors[0].messageEn,
        validationErrors: validation.errors,
      },
      { status: 400 }
    );
  }

  let targetSpecs = validation.specs;
  if (Array.isArray(body.retryRouteUids) && body.retryRouteUids.length > 0) {
    const retrySet = new Set(body.retryRouteUids);
    const filtered = targetSpecs.filter((s) => retrySet.has(s.routeUid));
    if (filtered.length > 0) {
      targetSpecs = filtered;
    }
  }

  const cacheKey = JSON.stringify({
    specs: targetSpecs.map((s) => `${s.origins.join(",")}->${s.destIata}:${s.depDate}:${s.retDate || ""}`),
    tripType,
    stopFilter,
    plusDays,
    adults,
    children,
    currency,
    lang,
  });

  const cached = getCachedValue<{
    results: FlightResultItem[];
    provider: "travelpayouts" | "demo";
    lastUpdated: string;
  }>(cacheKey);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
        } catch {
          // Stream closed by client cancel
        }
      };

      try {
        if (cached) {
          const cloned = cached.results.map((r) => ({ ...r }));
          const searchId = crypto.randomUUID();
          await saveSearchAndDeals({
            searchId,
            req: { ...body, adults, children, plusDays, tripType, stopFilter, currency, lang },
            results: cloned,
            durationMs: Date.now() - startedAt,
            meta: {
              sessionId: body.sessionId,
              visitorId: telemetry.visitorId,
              ipHash: telemetry.ipHash,
              provider: cached.provider,
              cacheHit: true,
              countryCode: telemetry.countryCode,
              userCity: telemetry.userCity,
              userRegion: telemetry.userRegion,
              deviceType: telemetry.deviceType,
              triggerSource: body.triggerSource,
              utmSource: body.utmSource,
              utmMedium: body.utmMedium,
              utmCampaign: body.utmCampaign,
            },
          });
          send({
            type: "init",
            total: targetSpecs.length,
            cacheHit: true,
            provider: cached.provider,
          });
          const payload: SearchResponsePayload = {
            searchId,
            results: cloned,
            lastUpdated: cached.lastUpdated,
            cacheHit: true,
            provider: cached.provider,
            durationMs: Date.now() - startedAt,
          };
          send({ type: "done", payload });
          controller.close();
          return;
        }

        const providerMode = process.env.TRAVELPAYOUTS_API_TOKEN ? "travelpayouts" : "demo";
        send({
          type: "init",
          total: targetSpecs.length,
          cacheHit: false,
          provider: providerMode,
        });

        const { data, coalesced } = await withSingleflight(cacheKey, async () => {
          const run = await runConcurrentFlightSearch({
            specs: targetSpecs,
            tripType,
            stopFilter,
            plusDays,
            adults,
            children,
            currency,
            lang,
            onProgress: (ev) => {
              send({ type: "progress", ...ev });
            },
          });
          const ts = formatNowBkkTimestamp();
          setCachedValue(
            cacheKey,
            { results: run.results, provider: run.provider, lastUpdated: ts },
            SEARCH_CACHE_TTL_MS
          );
          return { results: run.results, provider: run.provider, lastUpdated: ts };
        });

        const freshCopy = data.results.map((r) => ({ ...r }));
        const searchId = crypto.randomUUID();
        await saveSearchAndDeals({
          searchId,
          req: { ...body, adults, children, plusDays, tripType, stopFilter, currency, lang },
          results: freshCopy,
          durationMs: Date.now() - startedAt,
          meta: {
            sessionId: body.sessionId,
            visitorId: telemetry.visitorId,
            ipHash: telemetry.ipHash,
            provider: data.provider,
            cacheHit: coalesced,
            countryCode: telemetry.countryCode,
            userCity: telemetry.userCity,
            userRegion: telemetry.userRegion,
            deviceType: telemetry.deviceType,
            triggerSource: body.triggerSource,
            utmSource: body.utmSource,
            utmMedium: body.utmMedium,
            utmCampaign: body.utmCampaign,
          },
        });

        const payload: SearchResponsePayload = {
          searchId,
          results: freshCopy,
          lastUpdated: data.lastUpdated,
          cacheHit: coalesced,
          provider: data.provider,
          durationMs: Date.now() - startedAt,
        };
        send({ type: "done", payload });
      } catch (err) {
        send({
          type: "error",
          error:
            err instanceof Error
              ? err.message
              : lang === "th"
                ? "เกิดข้อผิดพลาดระหว่างค้นหาตั๋ว กรุณาลองใหม่"
                : "Search failed, please try again.",
        });
      } finally {
        try {
          controller.close();
        } catch {
          // ignore
        }
      }
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
