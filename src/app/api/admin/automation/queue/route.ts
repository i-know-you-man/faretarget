import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  deleteTopicQueueItem,
  listTopicQueue,
  upsertTopicQueueItem,
} from "@/lib/automation-store";
import { isSupabaseBlogPersistenceEnabled } from "@/lib/blog-store";
import type { UpsertTopicQueueInput } from "@/lib/blog-types";
import { isGeminiApiConfigured } from "@/lib/gemini-blog-ai";
import { isLineMessagingConfigured } from "@/lib/line-notify";

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  try {
    const status = req.nextUrl.searchParams.get("status") || "all";
    const items = await listTopicQueue(status);
    return NextResponse.json({
      items,
      status: {
        geminiConfigured: isGeminiApiConfigured(),
        lineConfigured: isLineMessagingConfigured(),
        travelpayoutsConfigured: Boolean((process.env.TRAVELPAYOUTS_API_TOKEN || "").trim()),
        supabaseConfigured: isSupabaseBlogPersistenceEnabled(),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed listing topic queue" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  let body: UpsertTopicQueueInput;
  try {
    body = (await req.json()) as UpsertTopicQueueInput;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (!body || !String(body.topic || "").trim()) {
    return NextResponse.json({ error: "กรุณาระบุหัวข้อบทความ (topic)" }, { status: 400 });
  }

  try {
    const saved = await upsertTopicQueueItem({
      ...body,
      status: body.status || "queued",
    });
    return NextResponse.json({ item: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed creating queue item" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  let body: UpsertTopicQueueInput;
  try {
    body = (await req.json()) as UpsertTopicQueueInput;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (!body?.id) {
    return NextResponse.json({ error: "Missing queue id" }, { status: 400 });
  }

  try {
    const saved = await upsertTopicQueueItem(body);
    return NextResponse.json({ item: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed updating queue item" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  let id = (req.nextUrl.searchParams.get("id") || "").trim();
  if (!id) {
    try {
      const body = (await req.json()) as { id?: string };
      id = String(body?.id || "").trim();
    } catch {
      id = "";
    }
  }
  if (!id) {
    return NextResponse.json({ error: "Missing queue id" }, { status: 400 });
  }

  const deleted = await deleteTopicQueueItem(id);
  if (!deleted) {
    return NextResponse.json({ error: "Queue item not found" }, { status: 404 });
  }
  return NextResponse.json({ deleted: true, id });
}
