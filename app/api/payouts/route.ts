import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { readAmount, readJsonObject, readString } from "@/lib/http";
import { MoneyError, parseNairaToKobo } from "@/lib/money";
import { paystackConfigured } from "@/lib/paystack";
import { listPayouts, requestWithdrawal, syncPendingPayouts } from "@/lib/services/payouts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireApiUser();
    if (user.role !== "MERCHANT") {
      throw new AppError("Only merchant accounts have withdrawals", 403, "merchant_only");
    }
    await syncPendingPayouts(user.id);
    return NextResponse.json({ payouts: listPayouts(user.id), sandbox: !paystackConfigured() });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireApiUser();
    if (user.role !== "MERCHANT") {
      throw new AppError("Only merchant accounts can withdraw", 403, "merchant_only");
    }
    const body = await readJsonObject(req);
    let amountKobo: number;
    try {
      amountKobo = parseNairaToKobo(readAmount(body, "amountNaira", "Amount"));
    } catch (error) {
      if (error instanceof MoneyError) throw new AppError(error.message, 400, "invalid_amount");
      throw error;
    }
    const result = await requestWithdrawal(user.id, {
      amountKobo,
      bankCode: readString(body, "bankCode", "Bank"),
      accountNumber: readString(body, "accountNumber", "Account number"),
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
