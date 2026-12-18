import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { readAmount, readJsonObject, readString } from "@/lib/http";
import { MoneyError, parseNairaToKobo } from "@/lib/money";
import { qrDataUrl } from "@/lib/qr";
import {
  createInvoice,
  listInvoicesForMerchant,
  listPaidInvoicesForBuyer,
} from "@/lib/services/invoices";
import { payUrl } from "@/lib/urls";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireApiUser();
    if (user.role === "MERCHANT") {
      return NextResponse.json({ role: user.role, invoices: listInvoicesForMerchant(user.id) });
    }
    return NextResponse.json({ role: user.role, invoices: listPaidInvoicesForBuyer(user.id) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireApiUser();
    if (user.role !== "MERCHANT") {
      throw new AppError("Only merchant accounts can create invoices", 403, "merchant_only");
    }
    const body = await readJsonObject(req);
    const itemDescription = readString(body, "itemDescription", "Item description");
    let amountKobo: number;
    try {
      amountKobo = parseNairaToKobo(readAmount(body, "amountNaira", "Amount"));
    } catch (error) {
      if (error instanceof MoneyError) throw new AppError(error.message, 400, "invalid_amount");
      throw error;
    }
    const invoice = createInvoice({ merchantId: user.id, itemDescription, amountKobo });
    const url = payUrl(invoice.id);
    return NextResponse.json(
      { invoice, payUrl: url, qrDataUrl: await qrDataUrl(url) },
      { status: 201 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
