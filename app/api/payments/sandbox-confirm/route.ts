import { NextResponse } from "next/server";
import { AppError, errorResponse } from "@/lib/errors";
import { readJsonObject, readOptionalString, readString } from "@/lib/http";
import { paystackConfigured } from "@/lib/paystack";
import { sandboxVirtualAccount } from "@/lib/sandbox";
import { getInvoiceView } from "@/lib/services/invoices";
import { confirmBankTransfer } from "@/lib/services/settlement";
import { normalizePhoneOrThrow } from "@/lib/services/users";
import { notifySettledReceipt } from "@/lib/services/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    if (paystackConfigured() && process.env.KOVA_SANDBOX !== "1") {
      throw new AppError(
        "Sandbox confirmation is disabled because live Paystack keys are configured",
        403,
        "sandbox_disabled",
      );
    }
    const body = await readJsonObject(req);
    const invoiceId = readString(body, "invoiceId", "Invoice ID");
    const invoice = getInvoiceView(invoiceId);
    if (invoice.status === "SETTLED" && invoice.receiptId) {
      return NextResponse.json({
        status: "SETTLED",
        alreadySettled: true,
        receiptId: invoice.receiptId,
        receiptPath: `/receipt/${invoice.receiptId}`,
        verifyPath: `/verify/${invoice.receiptId}`,
      });
    }
    const payerName = readOptionalString(body, "payerName")?.trim().slice(0, 80) || "Bank transfer guest (sandbox)";
    const phoneInput = readOptionalString(body, "phoneNumber") ?? readOptionalString(body, "payerPhone");
    const payerPhone = phoneInput?.trim() ? normalizePhoneOrThrow(phoneInput) : null;
    const sandbox = sandboxVirtualAccount(invoice.id);
    const result = confirmBankTransfer(invoice.id, { gatewayRef: sandbox.reference, payerName, payerPhone });
    if (!result.alreadySettled) {
      await notifySettledReceipt({ invoiceId: result.invoice.id, receiptId: result.receiptId });
    }
    return NextResponse.json({
      status: "SETTLED",
      alreadySettled: result.alreadySettled,
      sandbox: true,
      receiptId: result.receiptId,
      receiptPath: `/receipt/${result.receiptId}`,
      verifyPath: `/verify/${result.receiptId}`,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
