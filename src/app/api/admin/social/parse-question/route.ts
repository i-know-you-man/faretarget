import { NextRequest, NextResponse } from "next/server";
import { verifyAdminRequest } from "@/lib/admin-auth";
import { parseGroupFlightQuestionDetailed } from "@/lib/facebook-social";
import type { SmartPlusDays } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason || "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      question?: string;
      plusDays?: SmartPlusDays;
    };

    const question = String(body.question || "").trim();
    if (!question) {
      return NextResponse.json(
        { error: "กรุณาวางข้อความคำถามก่อนให้ AI แกะโจทย์" },
        { status: 400 }
      );
    }

    const plusDays: SmartPlusDays = [0, 1, 2, 3].includes(Number(body.plusDays))
      ? (Number(body.plusDays) as SmartPlusDays)
      : 0;

    const { parsed, usedAi, aiError } = await parseGroupFlightQuestionDetailed(
      question,
      plusDays
    );

    return NextResponse.json({
      ok: true,
      usedAi,
      aiError,
      parsed: {
        ...parsed,
        destination: parsed.dest,
        outboundDate: parsed.depDate,
        returnDate: parsed.retDate,
        passengers: parsed.adults,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to parse question" },
      { status: 500 }
    );
  }
}
