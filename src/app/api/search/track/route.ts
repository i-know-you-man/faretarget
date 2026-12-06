import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { checkRateLimit } from "@/lib/cache";
import { getSearchAnalyticsSnapshot, recordSearchTypeEvent } from "@/lib/deals-store";
import { collectRequestTelemetry, getClientIp } from "@/lib/request-meta";
import type { SearchTypeEventPayload, SearchTypeEventType } from "@/lib/types";

const ALLOWED_EVENTS = new Set<SearchTypeEventType>([
  "type_query",
  "zero_match",
  "select_item",
  "preset_click",
]);
const ALLOWED_SLOTS = new Set(["orig", "dest", "preset"]);

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`track:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ ok: false, error: "Rate limited" }, { status: 429 });
  }

  let body: SearchTypeEventPayload;
  try {
    body = (await req.json()) as SearchTypeEventPayload;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  if (!body || !ALLOWED_EVENTS.has(body.eventType) || !ALLOWED_SLOTS.has(body.inputSlot)) {
    return NextResponse.json({ ok: false, error: "Invalid event payload" }, { status: 400 });
  }

  const rawQuery = (body.rawQuery || "").trim();
  const selectedCode = (body.selectedCode || "").trim();
  if (!rawQuery && !selectedCode) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const telemetry = await collectRequestTelemetry(req, body.visitorId);
  const saved = await recordSearchTypeEvent({
    ...body,
    visitorId: telemetry.visitorId,
    ipHash: telemetry.ipHash,
    countryCode: telemetry.countryCode,
    userCity: telemetry.userCity,
    userRegion: telemetry.userRegion,
    deviceType: telemetry.deviceType,
  });

  return NextResponse.json({ ok: true, id: saved.id });
}

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  const rawLimit = Number(req.nextUrl.searchParams.get("limit") || 30);
  const limit = Math.max(1, Math.min(100, Number.isFinite(rawLimit) ? rawLimit : 30));
  const snapshot = await getSearchAnalyticsSnapshot(limit);

  return NextResponse.json(snapshot, {
    headers: { "Cache-Control": "no-store" },
  });
}
