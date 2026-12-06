import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import type { GearProduct } from "@/lib/gear-catalog";
import {
  listAdminGearProducts,
  seedDefaultGearProducts,
  upsertGearProduct,
} from "@/lib/gear-store";

export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  try {
    const res = await listAdminGearProducts();
    return NextResponse.json(res);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed listing affiliate products" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  let body: (Partial<GearProduct> & { action?: string }) | null = null;
  try {
    body = (await req.json()) as Partial<GearProduct> & { action?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  try {
    if (body?.action === "seed") {
      const result = await seedDefaultGearProducts();
      return NextResponse.json(result);
    }

    const saved = await upsertGearProduct(body || {});
    return NextResponse.json({ product: saved }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed saving affiliate product" },
      { status: 400 }
    );
  }
}
