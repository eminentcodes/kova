import { NextResponse } from "next/server";
import { errorResponse } from "@/lib/errors";
import {
  verifyWebhookSignature,
  type PaystackWebhookEvent,
} from "@/lib/paystack";
import {
  findInvoiceByGatewayRef,
  getInvoiceView,
} from "@/lib/services/invoices";
import { confirmBankTransfer } from "@/lib/services/settlement";
import { markPayoutFailed, markPayoutSuccess } from "@/lib/services/payouts";
import { notifySettledReceipt } from "@/lib/services/whatsapp";
import { AppError } from "@/lib/errors";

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

export async function POST(req: Request) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-paystack-signature");
  if (!verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  let event: PaystackWebhookEvent;
  try {
    event = JSON.parse(rawBody) as PaystackWebhookEvent;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (!event || typeof event.event !== "string" || !event.data) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    if (event.event === "charge.success") {
      const reference = String(event.data.reference ?? "").trim();
      if (!reference) return NextResponse.json({ ok: true, ignored: true });
      if (event.data.status && event.data.status !== "success") {
        return NextResponse.json({ ok: true, ignored: true });
      }
      if (event.data.currency && event.data.currency.toUpperCase() !== "NGN") {
        console.warn("[kova:paystack] unsupported currency", event.data.currency, reference);
        return NextResponse.json({ ok: true, ignored: true });
      }
      const metadata = parseMetadata(event.data.metadata);
      let invoiceId = typeof metadata.invoiceId === "string" ? metadata.invoiceId : "";
      let invoice = null as ReturnType<typeof getInvoiceView> | null;
      if (invoiceId) {
        try {
          invoice = getInvoiceView(invoiceId);
        } catch (error) {
          if (!(error instanceof AppError) || error.status !== 404) throw error;
        }
      }
      if (!invoice) invoice = findInvoiceByGatewayRef(reference);
      if (!invoice) {
        console.warn("[kova:paystack] charge.success for unknown invoice", reference);
        return NextResponse.json({ ok: true, ignored: true });
      }
      if (Number(event.data.amount) !== invoice.amountKobo) {
        console.error("[kova:paystack] amount mismatch", {
          invoiceId: invoice.id,
          expected: invoice.amountKobo,
          received: event.data.amount,
        });
        return NextResponse.json({ ok: true, ignored: true });
      }
      const customerName = [event.data.customer?.first_name, event.data.customer?.last_name]
        .filter(Boolean)
        .join(" ")
        .trim();
      const payerName =
        (typeof metadata.payerName === "string" && metadata.payerName) ||
        customerName ||
        event.data.customer?.email ||
        "Bank transfer guest";
      const payerPhone = typeof metadata.payerPhone === "string" ? metadata.payerPhone : undefined;
      const result = confirmBankTransfer(invoice.id, { gatewayRef: reference, payerName, payerPhone });
      if (!result.alreadySettled) {
        await notifySettledReceipt({ invoiceId: result.invoice.id, receiptId: result.receiptId });
      }
      return NextResponse.json({ ok: true, receiptId: result.receiptId });
    }

    if (event.event === "transfer.success") {
      const reference = String(event.data.reference ?? event.data.transfer_code ?? "").trim();
      if (reference) markPayoutSuccess(reference, event.data.transfer_code ?? null);
      return NextResponse.json({ ok: true });
    }

    if (event.event === "transfer.failed" || event.event === "transfer.reversed") {
      const reference = String(event.data.reference ?? event.data.transfer_code ?? "").trim();
      if (reference) {
        markPayoutFailed(reference, event.data.reason || `Paystack transfer ${event.event}`);
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true, ignored: true });
  } catch (error) {
    return errorResponse(error);
  }
}
