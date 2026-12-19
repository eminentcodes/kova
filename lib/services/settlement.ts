import type { DatabaseSync } from "node:sqlite";
import { canonicalJson, collapseSpaces, nowIso } from "../format";
import { AppError } from "../errors";
import { newReceiptId } from "../ids";
import { signCanonicalPayload } from "../pqc";
import { tryNormalizePhone } from "../phone";
import { withTransaction } from "../db";
import type { InvoiceRow, PaymentRail, ReceiptPayload, UserRow } from "../types";
import { getInvoiceView, normalizeInvoiceId } from "./invoices";

export interface SettleInvoiceOptions {
  rail: PaymentRail;
  payerId?: string | null;
  payerName?: string | null;
  payerPhone?: string | null;
  gatewayRef?: string | null;
}

export interface SettlementResult {
  receiptId: string;
  invoice: ReturnType<typeof getInvoiceView>;
  alreadySettled: boolean;
}

function uniqueReceiptId(db: DatabaseSync): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const id = newReceiptId();
    if (!db.prepare("SELECT 1 AS found FROM receipts WHERE id = ?").get(id)) return id;
  }
  throw new AppError("Could not allocate a receipt ID. Try again.", 500, "id_allocation_failed");
}

/**
 * Settle an invoice and issue its ML-DSA-65 signed receipt atomically.
 * Wallet debits, merchant credits, invoice status and receipt insertion share
 * one BEGIN IMMEDIATE transaction; repeated calls are idempotent.
 */
export function settleInvoice(invoiceIdInput: string, options: SettleInvoiceOptions): SettlementResult {
  const invoiceId = normalizeInvoiceId(invoiceIdInput);
  return withTransaction((db) => {
    const invoice = db.prepare("SELECT * FROM invoices WHERE id = ?").get(invoiceId) as unknown as InvoiceRow | undefined;
    if (!invoice) throw new AppError("Invoice not found", 404, "invoice_not_found");

    const existing = db.prepare("SELECT id FROM receipts WHERE invoice_id = ?").get(invoiceId) as unknown as
      | { id: string }
      | undefined;
    if (invoice.status === "SETTLED") {
      if (!existing) {
        throw new AppError("Invoice is settled but its receipt is missing", 500, "missing_receipt");
      }
      return { receiptId: existing.id, invoice: getInvoiceView(invoiceId), alreadySettled: true };
    }
    if (existing) {
      throw new AppError("Invoice has a receipt while still pending. Contact support.", 500, "corrupt_invoice");
    }
    if (options.rail !== "KOVA_WALLET" && options.rail !== "BANK_TRANSFER") {
      throw new AppError("Choose a valid payment rail", 400, "invalid_rail");
    }

    const merchant = db.prepare("SELECT * FROM users WHERE id = ?").get(invoice.merchant_id) as unknown as
      | UserRow
      | undefined;
    if (!merchant) throw new AppError("Merchant account not found", 404, "merchant_not_found");
    const merchantName = merchant.business_name || merchant.full_name;

    let payerId: string | null = null;
    let payerName: string | null = null;

    if (options.rail === "KOVA_WALLET") {
      if (!options.payerId) throw new AppError("Sign in to pay with Kova Wallet", 401, "payer_required");
      if (options.payerId === invoice.merchant_id) {
        throw new AppError("You cannot pay your own invoice", 400, "self_payment");
      }
      const payer = db.prepare("SELECT * FROM users WHERE id = ?").get(options.payerId) as unknown as
        | UserRow
        | undefined;
      if (!payer) throw new AppError("Payer account not found", 404, "payer_not_found");
      const debit = db
        .prepare(
          "UPDATE users SET wallet_balance_kobo = wallet_balance_kobo - ? WHERE id = ? AND wallet_balance_kobo >= ?",
        )
        .run(invoice.amount_kobo, payer.id, invoice.amount_kobo);
      if (Number(debit.changes) !== 1) {
        throw new AppError(
          "Insufficient Kova Wallet balance. Top up your demo wallet or pay by bank transfer.",
          400,
          "insufficient_funds",
        );
      }
      payerId = payer.id;
      payerName = payer.business_name || payer.full_name;
    } else {
      if (options.payerId) {
        const payer = db.prepare("SELECT * FROM users WHERE id = ?").get(options.payerId) as unknown as
          | UserRow
          | undefined;
        if (payer) {
          payerId = payer.id;
          payerName = payer.business_name || payer.full_name;
        }
      }
      if (!payerName) {
        const cleaned = collapseSpaces(String(options.payerName ?? "")).slice(0, 80);
        payerName = cleaned || "Bank transfer guest";
      }
    }

    const rawPayerPhone = options.payerPhone ?? invoice.payer_phone;
    const payerPhone = rawPayerPhone ? tryNormalizePhone(rawPayerPhone) : null;

    const credit = db
      .prepare("UPDATE users SET wallet_balance_kobo = wallet_balance_kobo + ? WHERE id = ?")
      .run(invoice.amount_kobo, merchant.id);
    if (Number(credit.changes) !== 1) {
      throw new AppError("Merchant account could not be credited", 500, "credit_failed");
    }

    const timestamp = nowIso();
    const receiptId = uniqueReceiptId(db);
    const payload: ReceiptPayload = {
      amountKobo: invoice.amount_kobo,
      invoiceId: invoice.id,
      merchant: merchantName,
      receiptId,
      status: "SETTLED",
      timestamp,
    };
    const canonical = canonicalJson(payload);
    const signed = signCanonicalPayload(canonical);

    const updated = db
      .prepare(
        `UPDATE invoices
         SET status = 'SETTLED', payment_rail = ?, gateway_ref = ?, payer_id = ?, payer_name = ?, payer_phone = ?, settled_at = ?
         WHERE id = ? AND status = 'PENDING'`,
      )
      .run(options.rail, options.gatewayRef?.trim() || null, payerId, payerName, payerPhone, timestamp, invoice.id);
    if (Number(updated.changes) !== 1) {
      throw new AppError("Invoice changed while settling. Try again.", 409, "settlement_race");
    }

    db.prepare(
      `INSERT INTO receipts (id, invoice_id, canonical_payload, mldsa_signature, key_id, algorithm, issued_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(receiptId, invoice.id, canonical, signed.signature, signed.keyId, signed.algorithm, timestamp);

    return { receiptId, invoice: getInvoiceView(invoice.id), alreadySettled: false };
  });
}

export function payWithWallet(invoiceId: string, payerId: string): SettlementResult {
  return settleInvoice(invoiceId, { rail: "KOVA_WALLET", payerId });
}

export function confirmBankTransfer(
  invoiceId: string,
  input: {
    gatewayRef: string;
    payerName?: string | null;
    payerId?: string | null;
    payerPhone?: string | null;
  },
): SettlementResult {
  const reference = String(input.gatewayRef ?? "").trim();
  if (!reference) throw new AppError("Missing payment reference", 400, "missing_reference");
  return settleInvoice(invoiceId, {
    rail: "BANK_TRANSFER",
    gatewayRef: reference,
    payerName: input.payerName,
    payerId: input.payerId,
    payerPhone: input.payerPhone,
  });
}
