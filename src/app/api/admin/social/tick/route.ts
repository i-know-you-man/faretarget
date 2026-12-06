import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { runScheduleTick } from "@/lib/social-scheduler";

function verifyCronSecret(req: NextRequest): boolean {
  const cronSecret = (process.env.CRON_SECRET || "").trim();
  if (!cronSecret) return false;
  const authHeader = (req.headers.get("authorization") || "").trim();
  const bearer = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerCron = (req.headers.get("x-cron-secret") || "").trim();
  const querySecret = (req.nextUrl.searchParams.get("secret") || "").trim();
  const candidate = bearer || headerCron || querySecret;
  return Boolean(candidate && candidate === cronSecret);
}

async function handleTick(req: NextRequest) {
  const adminAuth = await verifyAdminRequest(req);
  const cronAuthorized = verifyCronSecret(req);
  if (!adminAuth.ok && !cronAuthorized) {
    return NextResponse.json({ error: adminAuth.reason || "Unauthorized" }, { status: 401 });
  }

  let body: {
    forceRuleId?: string;
    dryRun?: boolean;
    windowMinutes?: number;
  } = {};

  if (req.method === "POST") {
    try {
      body = await req.json();
    } catch {
      body = {};
    }
  }

  const forceRuleId = body.forceRuleId || req.nextUrl.searchParams.get("forceRuleId") || undefined;
  const dryRun = body.dryRun ?? req.nextUrl.searchParams.get("dryRun") === "1";
  const windowMinutes = body.windowMinutes ?? Number(req.nextUrl.searchParams.get("windowMinutes") || "59");

  const siteBaseUrl =
    process.env.NEXT_PUBLIC_SITE_URL && !req.nextUrl.origin.includes("localhost")
      ? process.env.NEXT_PUBLIC_SITE_URL
      : req.nextUrl.origin;

  const result = await runScheduleTick({
    siteBaseUrl,
    forceRuleId,
    dryRun,
    windowMinutes: Number.isFinite(windowMinutes) ? windowMinutes : 59,
  });

  return NextResponse.json(result);
}

export async function GET(req: NextRequest) {
  return handleTick(req);
}

export async function POST(req: NextRequest) {
  return handleTick(req);
}
