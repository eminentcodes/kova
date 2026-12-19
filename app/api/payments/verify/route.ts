import { NextResponse } from "next/server";
import { AppError, errorResponse } from "@/lib/errors";
import { readJsonObject, readOptionalString, readString } from "@/lib/http";
import { paystackConfigured, verifyTransaction } from "@/lib/paystack";
import { getInvoiceView, setInvoicePayerPhone } from "@/lib/services/invoices";
import { confirmBankTransfer } from "@/lib/services/settlement";
import { normalizePhoneOrThrow } from "@/lib/services/users";
import { notifySettledReceipt } from "@/lib/services/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseMetadata(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  if (typeof raw === "object" && !Array.isArray(raw)) return raw as Record<string, unknown>;
  return {};
}

function settledPayload(receiptId: string, alreadySettled: boolean) {
  return {
    status: "SETTLED",
    alreadySettled,
    sandbox: false,
    receiptId,
    receiptPath: `/receipt/${receiptId}`,
    verifyPath: `/verify/${receiptId}`,
  };
}

export async function POST(req: Request) {
  try {
    const body = await readJsonObject(req);
    const invoiceId = readString(body, "invoiceId", "Invoice ID");
    const invoice = getInvoiceView(invoiceId);
    if (invoice.status === "SETTLED" && invoice.receiptId) {
      return NextResponse.json(settledPayload(invoice.receiptId, true));
    }
    if (!paystackConfigured()) {
      throw new AppError("Paystack is not configured", 409, "paystack_not_configured");
    }

    const providedReference = readOptionalString(body, "reference")?.trim() ?? "";
    const reference = providedReference || invoice.gatewayRef || "";
    if (!reference) {
      throw new AppError("No Paystack reference is available for this invoice", 400, "missing_reference");
    }

    let verified: Awaited<ReturnType<typeof verifyTransaction>>;
    try {
      verified = await verifyTransaction(reference);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not verify Paystack payment";
      throw new AppError(message, 502, "paystack_verify_failed");
    }

    const metadata = parseMetadata(verified.metadata);
    const metaInvoiceId = typeof metadata.invoiceId === "string" ? metadata.invoiceId : "";
    if (metaInvoiceId && metaInvoiceId !== invoice.id) {
      throw new AppError("This payment reference belongs to a different invoice", 409, "reference_mismatch");
    }
    if (metaInvoiceId !== invoice.id && invoice.gatewayRef !== verified.reference) {
      throw new AppError("This payment reference does not match the invoice", 409, "reference_mismatch");
    }

    if (verified.status !== "success") {
      return NextResponse.json({
        status: verified.status.toUpperCase(),
        settled: false,
        sandbox: false,
        message: `Paystack reports the payment as ${verified.status}.`,
      });
    }
    if (verified.currency && verified.currency.toUpperCase() !== "NGN") {
      throw new AppError("Paystack payment currency is not NGN", 409, "currency_mismatch");
    }
    if (Number(verified.amount) !== invoice.amountKobo) {
      console.error("[kova:paystack] verify amount mismatch", {
        invoiceId: invoice.id,
        expected: invoice.amountKobo,
        received: verified.amount,
      });
      throw new AppError("Paystack amount does not match this invoice", 409, "amount_mismatch");
    }

    const metadataPhone = typeof metadata.payerPhone === "string" ? metadata.payerPhone.trim() : "";
    let payerPhone: string | null = null;
    if (metadataPhone) {
      try {
        payerPhone = normalizePhoneOrThrow(metadataPhone);
        setInvoicePayerPhone(invoice.id, payerPhone);
      } catch {
        payerPhone = null;
      }
    }

    const customerName = [verified.customer?.first_name, verified.customer?.last_name]
      .filter(Boolean)
      .join(" ")
      .trim();
    const payerName =
      (typeof metadata.payerName === "string" && metadata.payerName) ||
      customerName ||
      verified.customer?.email ||
      "Bank transfer guest";

    const result = confirmBankTransfer(invoice.id, {
      gatewayRef: verified.reference || reference,
      payerName,
      payerPhone,
    });
    if (!result.alreadySettled) {
      await notifySettledReceipt({ invoiceId: result.invoice.id, receiptId: result.receiptId });
    }
    return NextResponse.json(settledPayload(result.receiptId, result.alreadySettled));
  } catch (error) {
    return errorResponse(error);
  }
}
