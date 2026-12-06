import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import type { GearProduct } from "@/lib/gear-catalog";
import {
  deleteGearProduct,
  setGearProductActive,
  upsertGearProduct,
} from "@/lib/gear-store";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  let body: Partial<GearProduct> = {};
  try {
    body = (await req.json()) as Partial<GearProduct>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  try {
    if (!body.title_th && typeof body.is_active === "boolean") {
      await setGearProductActive(id, body.is_active);
      return NextResponse.json({ ok: true, is_active: body.is_active });
    }
    const saved = await upsertGearProduct({ ...body, id });
    return NextResponse.json({ product: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed updating affiliate product" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.reason || "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    await deleteGearProduct(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed deleting affiliate product" },
      { status: 500 }
    );
  }
}
