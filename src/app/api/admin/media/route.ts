import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  deleteBlogMediaImage,
  listBlogMediaImages,
  MEDIA_MAX_BYTES,
  saveBlogImageBuffer,
} from "@/lib/media-storage";

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }
  try {
    const items = await listBlogMediaImages(100);
    return NextResponse.json({ items });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed listing media" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }
  const name = (req.nextUrl.searchParams.get("name") || "").trim();
  if (!name) {
    return NextResponse.json({ error: "Missing file name" }, { status: 400 });
  }
  const deleted = await deleteBlogMediaImage(name);
  return NextResponse.json({ deleted });
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart/form-data upload" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing image file" }, { status: 400 });
  }

  if (!ALLOWED_IMAGE_MIME_TYPES[file.type]) {
    return NextResponse.json(
      { error: "รองรับเฉพาะไฟล์รูปภาพ PNG, JPEG, WEBP และ AVIF เท่านั้น" },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MEDIA_MAX_BYTES) {
    return NextResponse.json(
      { error: "ขนาดไฟล์รูปภาพต้องไม่เกิน 5 MB" },
      { status: 400 }
    );
  }

  const buf = new Uint8Array(await file.arrayBuffer());
  const slugRaw = String(form.get("slug") || "blog-media");
  const altText = String(form.get("alt") || "").trim();

  try {
    const saved = await saveBlogImageBuffer({
      bytes: buf,
      mimeType: file.type,
      slugPrefix: slugRaw,
    });
    return NextResponse.json({
      url: saved.url,
      alt: altText,
      storage: saved.storage,
      markdownSnippet: `![${altText}](${saved.url})`,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Upload failed";
    const status = msg.includes("Supabase Storage upload failed") ? 502 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
