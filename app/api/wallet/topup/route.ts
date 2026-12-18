import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { readJsonObject } from "@/lib/http";
import { DEMO_TOPUP_KOBO, MoneyError, parseNairaToKobo } from "@/lib/money";
import { topUpDemoWallet } from "@/lib/services/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const user = await requireApiUser();
    let body: Record<string, unknown> = {};
    try {
      body = await readJsonObject(req);
    } catch {
      body = {};
    }
    let amountKobo = DEMO_TOPUP_KOBO;
    if (body.amountNaira !== undefined && body.amountNaira !== null && body.amountNaira !== "") {
      try {
        const raw = typeof body.amountNaira === "number" ? body.amountNaira : String(body.amountNaira);
        amountKobo = parseNairaToKobo(raw);
      } catch (error) {
        if (error instanceof MoneyError) throw new AppError(error.message, 400, "invalid_amount");
        throw error;
      }
    }
    const updated = topUpDemoWallet(user.id, amountKobo);
    return NextResponse.json({ user: updated });
  } catch (error) {
    return errorResponse(error);
  }
}
