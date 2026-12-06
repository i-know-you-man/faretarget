import { NextRequest, NextResponse } from "next/server";

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  avif: "image/avif",
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ name: string }> }
) {
  const { name } = await context.params;
  if (!/^[a-z0-9][a-z0-9._-]{2,140}\.(png|jpg|jpeg|webp|avif)$/i.test(name)) {
    return new NextResponse("Not Found", { status: 404 });
  }

  try {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const filePath = path.join(process.cwd(), ".local-uploads", path.basename(name));
    const buf = await fs.readFile(filePath);
    const ext = name.split(".").pop()?.toLowerCase() || "png";
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": MIME_BY_EXT[ext] || "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new NextResponse("Not Found", { status: 404 });
  }
}
