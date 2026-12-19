import { NextResponse } from "next/server";
import { AppError, errorResponse } from "@/lib/errors";
import { readJsonObject, readOptionalString, readString } from "@/lib/http";
import { randomToken } from "@/lib/ids";
import { initializeTransaction, paystackConfigured } from "@/lib/paystack";
import { sandboxVirtualAccount } from "@/lib/sandbox";
import { getInvoiceView, setInvoiceGatewayRef, setInvoicePayerPhone } from "@/lib/services/invoices";
import { normalizePhoneOrThrow } from "@/lib/services/users";
import { getAppUrl } from "@/lib/urls";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  try {
    const body = await readJsonObject(req);
    const invoiceId = readString(body, "invoiceId", "Invoice ID");
    const invoice = getInvoiceView(invoiceId);
    if (invoice.status !== "PENDING") {
      throw new AppError("This invoice is already settled", 409, "invoice_settled");
    }

    const phoneInput = readOptionalString(body, "phoneNumber") ?? readOptionalString(body, "payerPhone");
    const payerPhone = phoneInput?.trim() ? normalizePhoneOrThrow(phoneInput) : null;
    if (payerPhone) setInvoicePayerPhone(invoice.id, payerPhone);

    if (!paystackConfigured()) {
      return NextResponse.json({
        sandbox: true,
        invoiceId: invoice.id,
        sandboxAccount: sandboxVirtualAccount(invoice.id),
        message: "Sandbox bank rail active. No live Paystack keys are configured.",
      });
    }

    const emailInput = readOptionalString(body, "email")?.trim() ?? "";
    const email = EMAIL_PATTERN.test(emailInput) ? emailInput : `payer+${invoice.id.toLowerCase()}@kova.demo`;
    const payerName = readOptionalString(body, "payerName")?.trim().slice(0, 80) || "Bank transfer guest";
    const reference = `KOVA-${invoice.id}-${randomToken(4).toUpperCase()}`;
    try {
      const initialized = await initializeTransaction({
        email,
        amountKobo: invoice.amountKobo,
        reference,
        callbackUrl: `${getAppUrl()}/pay/${invoice.id}`,
        metadata: { invoiceId: invoice.id, payerName, payerPhone: payerPhone ?? undefined },
      });
      setInvoiceGatewayRef(invoice.id, initialized.reference);
      return NextResponse.json({
        sandbox: false,
        authorizationUrl: initialized.authorizationUrl,
        reference: initialized.reference,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not start Paystack checkout";
      throw new AppError(message, 502, "paystack_initialize_failed");
    }
  } catch (error) {
    return errorResponse(error);
  }
}
