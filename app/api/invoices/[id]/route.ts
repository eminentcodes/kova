import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/errors";
import { paystackConfigured } from "@/lib/paystack";
import { qrDataUrl } from "@/lib/qr";
import { sandboxVirtualAccount } from "@/lib/sandbox";
import { getInvoiceView } from "@/lib/services/invoices";
import { payUrl, receiptUrl, verifyUrl } from "@/lib/urls";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const invoice = getInvoiceView(id);
    const url = payUrl(invoice.id);
    const settled = invoice.status === "SETTLED" && invoice.receiptId;
    return NextResponse.json({
      invoice,
      payUrl: url,
      qrDataUrl: await qrDataUrl(url),
      receiptUrl: settled && invoice.receiptId ? receiptUrl(invoice.receiptId) : null,
      verifyUrl: settled && invoice.receiptId ? verifyUrl(invoice.receiptId) : null,
      sandbox: !paystackConfigured(),
      sandboxAccount: !paystackConfigured() ? sandboxVirtualAccount(invoice.id) : null,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
