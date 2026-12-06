import { sanitizeSlug } from "@/lib/blog-store";

export const MEDIA_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_IMAGE_MIME_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/avif": "avif",
};

export function hasValidImageMagicBytes(bytes: Uint8Array, mime: string): boolean {
  if (bytes.length < 12) return false;
  if (mime === "image/png") {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (mime === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === "image/webp") {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  if (mime === "image/avif") {
    return bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70;
  }
  return false;
}

export interface SaveMediaResult {
  url: string;
  fileName: string;
  storage: "supabase" | "local";
}

export async function saveBlogImageBuffer(params: {
  bytes: Uint8Array;
  mimeType: string;
  slugPrefix?: string;
}): Promise<SaveMediaResult> {
  const { bytes, mimeType } = params;
  const ext = ALLOWED_IMAGE_MIME_TYPES[mimeType];
  if (!ext) {
    throw new Error("รองรับเฉพาะไฟล์รูปภาพ PNG, JPEG, WEBP และ AVIF เท่านั้น");
  }
  if (bytes.length <= 0 || bytes.length > MEDIA_MAX_BYTES) {
    throw new Error("ขนาดไฟล์รูปภาพต้องไม่เกิน 5 MB");
  }
  if (!hasValidImageMagicBytes(bytes, mimeType)) {
    throw new Error("ไฟล์รูปภาพไม่ถูกต้องหรือเสียหาย (Invalid magic header)");
  }

  const slugPrefix = (sanitizeSlug(params.slugPrefix || "blog-media") || "blog-media").slice(0, 64);
  const safeSuffix = crypto.randomUUID().slice(0, 8);
  const fileName = `${slugPrefix}-${Date.now()}-${safeSuffix}.${ext}`;

  const sbUrl = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const sbKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

  if (sbUrl && sbKey) {
    const objectPath = `blog/${fileName}`;
    const headers: Record<string, string> = {
      apikey: sbKey,
      "Content-Type": mimeType,
      "x-upsert": "true",
    };
    if (sbKey.startsWith("eyJ") && sbKey.split(".").length === 3) {
      headers.Authorization = `Bearer ${sbKey}`;
    }

    const uploadResp = await fetch(`${sbUrl}/storage/v1/object/blog-media/${objectPath}`, {
      method: "POST",
      headers,
      body: bytes.slice(),
    });
    if (!uploadResp.ok) {
      const errTxt = await uploadResp.text();
      throw new Error(`Supabase Storage upload failed (${uploadResp.status}): ${errTxt.slice(0, 160)}`);
    }

    return {
      url: `${sbUrl}/storage/v1/object/public/blog-media/${objectPath}`,
      fileName,
      storage: "supabase",
    };
  }

  // Localhost disk fallback served reliably by /api/media/[name]
  const fs = await import("node:fs/promises");
  const path = await import("node:path");
  const uploadDir = path.join(process.cwd(), ".local-uploads");
  await fs.mkdir(uploadDir, { recursive: true });
  await fs.writeFile(path.join(uploadDir, fileName), bytes);
  return {
    url: `/api/media/${fileName}`,
    fileName,
    storage: "local",
  };
}

export interface MediaLibraryItem {
  name: string;
  url: string;
  sizeBytes: number;
  createdAt: string;
  storage: "supabase" | "local";
}

export async function listBlogMediaImages(limit = 100): Promise<MediaLibraryItem[]> {
  const sbUrl = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const sbKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

  if (sbUrl && sbKey) {
    const headers: Record<string, string> = {
      apikey: sbKey,
      "Content-Type": "application/json",
    };
    if (sbKey.startsWith("eyJ") && sbKey.split(".").length === 3) {
      headers.Authorization = `Bearer ${sbKey}`;
    }

    const resp = await fetch(`${sbUrl}/storage/v1/object/list/blog-media`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        prefix: "blog",
        limit,
        offset: 0,
        sortBy: { column: "created_at", order: "desc" },
      }),
    });
    if (!resp.ok) {
      throw new Error(`Supabase Storage list failed (${resp.status})`);
    }
    const rows = (await resp.json()) as Array<{
      name?: string;
      id?: string | null;
      created_at?: string;
      metadata?: { size?: number };
    }>;

    return (Array.isArray(rows) ? rows : [])
      .filter((r) => r.name && !r.name.endsWith("/") && /\.(png|jpe?g|webp|avif)$/i.test(r.name))
      .map((r) => {
        const cleanName = r.name!.replace(/^blog\//, "");
        return {
          name: cleanName,
          url: `${sbUrl}/storage/v1/object/public/blog-media/blog/${encodeURIComponent(cleanName)}`,
          sizeBytes: Number(r.metadata?.size || 0),
          createdAt: r.created_at || "",
          storage: "supabase" as const,
        };
      });
  }

  return [];
}

export async function deleteBlogMediaImage(fileName: string): Promise<boolean> {
  const safeName = fileName.replace(/^blog\//, "").replace(/[^a-zA-Z0-9._-]/g, "");
  if (!safeName) return false;

  const sbUrl = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const sbKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (sbUrl && sbKey) {
    const headers: Record<string, string> = {
      apikey: sbKey,
      "Content-Type": "application/json",
    };
    if (sbKey.startsWith("eyJ") && sbKey.split(".").length === 3) {
      headers.Authorization = `Bearer ${sbKey}`;
    }
    const resp = await fetch(`${sbUrl}/storage/v1/object/blog-media`, {
      method: "DELETE",
      headers,
      body: JSON.stringify({ prefixes: [`blog/${safeName}`] }),
    });
    return resp.ok;
  }
  return false;
}
