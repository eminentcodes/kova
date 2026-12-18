import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/errors";
import { qrDataUrl } from "@/lib/qr";
import { getReceiptView } from "@/lib/services/receipts";
import { receiptUrl, verifyUrl } from "@/lib/urls";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const receipt = getReceiptView(id);
    const url = verifyUrl(receipt.id);
    return NextResponse.json({
      receipt,
      verifyUrl: url,
      receiptUrl: receiptUrl(receipt.id),
      qrDataUrl: await qrDataUrl(url),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
