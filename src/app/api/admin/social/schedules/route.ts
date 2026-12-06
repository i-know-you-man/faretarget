import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { isFacebookGraphConfigured, type FacebookContentPillar } from "@/lib/facebook-social";
import {
  deleteScheduleRule,
  getBangkokClockNow,
  listScheduleRules,
  upsertScheduleRule,
} from "@/lib/social-scheduler";

export async function GET(req: NextRequest) {
  const adminAuth = await verifyAdminRequest(req);
  if (!adminAuth.ok) {
    return NextResponse.json({ error: adminAuth.reason || "Unauthorized" }, { status: 401 });
  }

  const { rules, tableMissing } = await listScheduleRules();
  return NextResponse.json({
    rules,
    tableMissing,
    bangkokNow: getBangkokClockNow(),
    fbGraphConfigured: isFacebookGraphConfigured(),
    cronSecretConfigured: Boolean((process.env.CRON_SECRET || "").trim()),
  });
}

export async function POST(req: NextRequest) {
  const adminAuth = await verifyAdminRequest(req);
  if (!adminAuth.ok) {
    return NextResponse.json({ error: adminAuth.reason || "Unauthorized" }, { status: 401 });
  }

  let body: {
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
    resetLastRun?: boolean;
  } = {};

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { rule, tableMissing } = await upsertScheduleRule({
    id: body.id,
    label: body.label,
    enabled: body.enabled,
    day_of_week: body.day_of_week,
    post_time: body.post_time,
    pillar: body.pillar,
    origin: body.origin,
    dest: body.dest,
    cooldown_days: body.cooldown_days,
    auto_publish: body.auto_publish,
    ...(body.resetLastRun ? { last_run_date: null } : {}),
  });

  return NextResponse.json({ rule, tableMissing });
}

export async function DELETE(req: NextRequest) {
  const adminAuth = await verifyAdminRequest(req);
  if (!adminAuth.ok) {
    return NextResponse.json({ error: adminAuth.reason || "Unauthorized" }, { status: 401 });
  }

  let id = req.nextUrl.searchParams.get("id") || "";
  if (!id) {
    try {
      const body = (await req.json()) as { id?: string };
      id = body.id || "";
    } catch {
      id = "";
    }
  }

  if (!id.trim()) {
    return NextResponse.json({ error: "Missing schedule id" }, { status: 400 });
  }

  const result = await deleteScheduleRule(id.trim());
  return NextResponse.json(result);
}
