import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { factCheckBlogDraft } from "@/lib/blog-fact-check";
import type { BlogReferenceItem } from "@/lib/blog-types";

export async function POST(req: NextRequest) {
  const adminAuth = await verifyAdminRequest(req);
  if (!adminAuth.ok) {
    return NextResponse.json({ error: adminAuth.reason || "Unauthorized" }, { status: 401 });
  }

  let body: {
    h1?: string;
    content_markdown?: string;
    origin?: string;
    dest?: string;
    references_json?: BlogReferenceItem[];
  } = {};

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.content_markdown?.trim()) {
    return NextResponse.json({ error: "กรุณามีเนื้อหาบทความก่อนกดตรวจสอบ" }, { status: 400 });
  }

  try {
    const report = await factCheckBlogDraft({
      h1: body.h1 || "",
      content_markdown: body.content_markdown,
      origin: body.origin,
      dest: body.dest,
      references_json: body.references_json,
    });
    return NextResponse.json({ report });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Fact-check failed" },
      { status: 500 }
    );
  }
}
