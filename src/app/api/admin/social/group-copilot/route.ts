import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { runFacebookGroupCopilot } from "@/lib/facebook-social";
import type { SmartPlusDays, TripType } from "@/lib/types";

interface GroupCopilotRequestBody {
  question?: string;
  origin?: string;
  dest?: string;
  depDate?: string;
  retDate?: string | null;
  tripType?: TripType;
  adults?: number;
  plusDays?: SmartPlusDays;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, x-admin-secret, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  const adminAuth = await verifyAdminRequest(req);
  if (!adminAuth.ok) {
    return NextResponse.json(
      { error: adminAuth.reason || "Unauthorized" },
      { status: 401, headers: CORS_HEADERS }
    );
  }

  let body: GroupCopilotRequestBody = {};
  try {
    body = (await req.json()) as GroupCopilotRequestBody;
  } catch {
    body = {};
  }

  const question = String(body.question || "").trim();
  if (!question && !body.dest) {
    return NextResponse.json(
      { error: "กรุณาวางข้อความคำถามจากกลุ่ม Facebook เช่น 'หาตั๋วเครื่องบินไปฮ่องกง 8-10/1/27 2 ใบ'" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  try {
    const siteBaseUrl =
      process.env.NEXT_PUBLIC_SITE_URL && !req.nextUrl.origin.includes("localhost")
        ? process.env.NEXT_PUBLIC_SITE_URL
        : req.nextUrl.origin;

    const result = await runFacebookGroupCopilot({
      rawQuestion: question || `หาตั๋วไป ${body.dest}`,
      overrideOrigin: body.origin,
      overrideDest: body.dest,
      overrideDepDate: body.depDate,
      overrideRetDate: body.retDate,
      overrideTripType: body.tripType,
      overrideAdults: body.adults,
      overridePlusDays: body.plusDays,
      siteBaseUrl,
    });

    return NextResponse.json(result, { status: 200, headers: CORS_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to run Group Copilot" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
