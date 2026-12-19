import type { DatabaseSync } from "node:sqlite";
import { AppError } from "../errors";
import { collapseSpaces, nowIso } from "../format";
import { newInvoiceId } from "../ids";
import { formatKobo, MAX_INVOICE_KOBO, MIN_INVOICE_KOBO } from "../money";
import { queryAll, queryOne, withTransaction } from "../db";
import type { InvoiceRow, InvoiceView, PaymentRail, UserRow } from "../types";

export interface InvoiceJoinedRow extends InvoiceRow {
  merchant_name: string;
  receipt_id: string | null;
}

const INVOICE_SELECT = `
  SELECT i.*, COALESCE(u.business_name, u.full_name) AS merchant_name, r.id AS receipt_id
  FROM invoices i
  JOIN users u ON u.id = i.merchant_id
  LEFT JOIN receipts r ON r.invoice_id = i.id
`;

export function normalizeInvoiceId(input: string): string {
  const raw = String(input ?? "").trim();
  const segment = raw.includes("/") ? raw.split(/[?#]/)[0].split("/").filter(Boolean).pop() ?? "" : raw;
  return segment.toUpperCase();
}

export function toInvoiceView(row: InvoiceJoinedRow): InvoiceView {
  return {
    id: row.id,
    merchantId: row.merchant_id,
    merchantName: row.merchant_name,
    itemDescription: row.item_description,
    amountKobo: row.amount_kobo,
    status: row.status,
    paymentRail: row.payment_rail,
    gatewayRef: row.gateway_ref,
    payerId: row.payer_id,
    payerName: row.payer_name,
    receiptId: row.receipt_id,
    createdAt: row.created_at,
    settledAt: row.settled_at,
  };
}

function queryJoinedInvoice(id: string): InvoiceJoinedRow | undefined {
  return queryOne<InvoiceJoinedRow>(`${INVOICE_SELECT} WHERE i.id = ?`, id);
}

export function getInvoiceView(idInput: string): InvoiceView {
  const id = normalizeInvoiceId(idInput);
  const row = queryJoinedInvoice(id);
  if (!row) throw new AppError("Invoice not found", 404, "invoice_not_found");
  return toInvoiceView(row);
}

export function findInvoiceByGatewayRef(reference: string): InvoiceView | null {
  const ref = String(reference ?? "").trim();
  if (!ref) return null;
  const row = queryOne<InvoiceJoinedRow>(
    `${INVOICE_SELECT} WHERE i.gateway_ref = ? ORDER BY i.rowid DESC LIMIT 1`,
    ref,
  );
  return row ? toInvoiceView(row) : null;
}

function validateItemDescription(input: string): string {
  const item = collapseSpaces(String(input ?? ""));
  if (item.length < 2 || item.length > 120) {
    throw new AppError("Describe the item in 2 to 120 characters", 400, "invalid_item");
  }
  return item;
}

function validateAmount(amountKobo: number): number {
  if (!Number.isSafeInteger(amountKobo) || amountKobo < MIN_INVOICE_KOBO || amountKobo > MAX_INVOICE_KOBO) {
    throw new AppError(
      `Invoice amount must be between ${formatKobo(MIN_INVOICE_KOBO)} and ${formatKobo(MAX_INVOICE_KOBO)}`,
      400,
      "invalid_amount",
    );
  }
  return amountKobo;
}

function uniqueInvoiceId(db: DatabaseSync): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const id = newInvoiceId();
    if (!db.prepare("SELECT 1 AS found FROM invoices WHERE id = ?").get(id)) return id;
  }
  throw new AppError("Could not allocate an invoice ID. Try again.", 500, "id_allocation_failed");
}

export function createInvoice(input: {
  merchantId: string;
  itemDescription: string;
  amountKobo: number;
}): InvoiceView {
  const itemDescription = validateItemDescription(input.itemDescription);
  const amountKobo = validateAmount(input.amountKobo);
  return withTransaction((db) => {
    const merchant = db.prepare("SELECT * FROM users WHERE id = ?").get(input.merchantId) as unknown as UserRow | undefined;
    if (!merchant) throw new AppError("Merchant account not found", 404, "merchant_not_found");
    if (merchant.role !== "MERCHANT") {
      throw new AppError("Only merchant accounts can create invoices", 403, "merchant_only");
    }
    const id = uniqueInvoiceId(db);
    db.prepare(
      `INSERT INTO invoices (id, merchant_id, item_description, amount_kobo, status, created_at)
       VALUES (?, ?, ?, ?, 'PENDING', ?)`,
    ).run(id, merchant.id, itemDescription, amountKobo, nowIso());
    const row = db.prepare(`${INVOICE_SELECT} WHERE i.id = ?`).get(id) as unknown as InvoiceJoinedRow;
    return toInvoiceView(row);
  });
}

export function listInvoicesForMerchant(merchantId: string, limit = 50): InvoiceView[] {
  const rows = queryAll<InvoiceJoinedRow>(
    `${INVOICE_SELECT} WHERE i.merchant_id = ? ORDER BY i.created_at DESC, i.rowid DESC LIMIT ?`,
    merchantId,
    limit,
  );
  return rows.map(toInvoiceView);
}

export function listPaidInvoicesForBuyer(buyerId: string, limit = 30): InvoiceView[] {
  const rows = queryAll<InvoiceJoinedRow>(
    `${INVOICE_SELECT} WHERE i.payer_id = ? AND i.status = 'SETTLED' ORDER BY i.settled_at DESC, i.rowid DESC LIMIT ?`,
    buyerId,
    limit,
  );
  return rows.map(toInvoiceView);
}

export function setInvoiceGatewayRef(invoiceId: string, reference: string): void {
  withTransaction((db) => {
    db.prepare("UPDATE invoices SET gateway_ref = ? WHERE id = ? AND status = 'PENDING'").run(reference, invoiceId);
  });
}

export function setInvoicePayerPhone(invoiceId: string, phone: string | null): void {
  withTransaction((db) => {
    db.prepare("UPDATE invoices SET payer_phone = ? WHERE id = ? AND status = 'PENDING'").run(phone, invoiceId);
  });
}

export function getInvoicePayerPhone(invoiceIdInput: string): string | null {
  const row = queryOne<{ payer_phone: string | null }>(
    "SELECT payer_phone FROM invoices WHERE id = ?",
    normalizeInvoiceId(invoiceIdInput),
  );
  return row?.payer_phone ?? null;
}

export function paymentRailLabel(rail: PaymentRail | null | undefined): string {
  if (rail === "KOVA_WALLET") return "Kova Wallet";
  if (rail === "BANK_TRANSFER") return "Bank transfer";
  return "Unpaid";
}
