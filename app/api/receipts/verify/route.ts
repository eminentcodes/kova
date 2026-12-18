import { NextResponse } from "next/server";
import { AppError, errorResponse } from "@/lib/errors";
import { readJsonObject, readOptionalString, readString } from "@/lib/http";
import { MoneyError, parseNairaToKobo } from "@/lib/money";
import { verifyReceipt } from "@/lib/services/receipts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await readJsonObject(req);
    const receiptId = readString(body, "receiptId", "Receipt ID");
    const tamperedRaw = readOptionalString(body, "tamperedAmountNaira");
    let tamperedAmountKobo: number | null = null;
    if (tamperedRaw !== undefined && tamperedRaw.trim() !== "") {
      try {
        tamperedAmountKobo = parseNairaToKobo(tamperedRaw);
      } catch (error) {
        if (error instanceof MoneyError) throw new AppError(error.message, 400, "invalid_amount");
        throw error;
      }
    }
    const verification = verifyReceipt(receiptId, { tamperedAmountKobo });
    return NextResponse.json({ verification });
  } catch (error) {
    return errorResponse(error);
  }
}
