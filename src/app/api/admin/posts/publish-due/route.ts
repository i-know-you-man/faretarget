import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { publishDueScheduledBlogPosts } from "@/lib/blog-store";

function verifyCronSecret(req: NextRequest): boolean {
  const cronSecret = (process.env.CRON_SECRET || "").trim();
  if (!cronSecret) return false;
  const authHeader = (req.headers.get("authorization") || "").trim();
  const bearer = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerCron = (req.headers.get("x-cron-secret") || "").trim();
  const candidate = bearer || headerCron;
  return Boolean(candidate && candidate === cronSecret);
}

async function handlePublishDue(req: NextRequest) {
  const adminAuth = await verifyAdminRequest(req);
  const cronAuthorized = verifyCronSecret(req);
  if (!adminAuth.ok && !cronAuthorized) {
    return NextResponse.json({ error: adminAuth.reason || "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await publishDueScheduledBlogPosts();
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed publishing scheduled posts" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  return handlePublishDue(req);
}

export async function POST(req: NextRequest) {
  return handlePublishDue(req);
}
