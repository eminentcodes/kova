import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { errorResponse } from "@/lib/errors";
import { payWithWallet } from "@/lib/services/settlement";
import { notifySettledReceipt } from "@/lib/services/whatsapp";
import { receiptUrl, verifyUrl } from "@/lib/urls";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const result = payWithWallet(id, user.id);
    if (!result.alreadySettled) {
      await notifySettledReceipt({ invoiceId: result.invoice.id, receiptId: result.receiptId });
    }
    return NextResponse.json({
      status: "SETTLED",
      receiptId: result.receiptId,
      alreadySettled: result.alreadySettled,
      invoice: result.invoice,
      receiptPath: `/receipt/${result.receiptId}`,
      verifyPath: `/verify/${result.receiptId}`,
      receiptUrl: receiptUrl(result.receiptId),
      verifyUrl: verifyUrl(result.receiptId),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
