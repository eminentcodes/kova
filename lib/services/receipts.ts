import { canonicalJson, formatLagosDateTime, truncateMiddle } from "../format";
import { AppError } from "../errors";
import { queryOne } from "../db";
import { verifyCanonicalPayload } from "../pqc";
import type {
  InvoiceStatus,
  PaymentRail,
  ReceiptPayload,
  ReceiptRow,
  ReceiptVerification,
  ReceiptView,
} from "../types";
import { verifyUrl } from "../urls";

interface ReceiptJoinedRow extends ReceiptRow {
  merchant_id: string;
  merchant_name: string;
  item_description: string;
  amount_kobo: number;
  invoice_status: InvoiceStatus;
  payment_rail: PaymentRail | null;
  payer_name: string | null;
}

const RECEIPT_SELECT = `
  SELECT r.*,
         i.merchant_id AS merchant_id,
         i.item_description AS item_description,
         i.amount_kobo AS amount_kobo,
         i.status AS invoice_status,
         i.payment_rail AS payment_rail,
         i.payer_name AS payer_name,
         COALESCE(u.business_name, u.full_name) AS merchant_name
  FROM receipts r
  JOIN invoices i ON i.id = r.invoice_id
  JOIN users u ON u.id = i.merchant_id
`;

export function normalizeReceiptId(input: string): string {
  const raw = String(input ?? "").trim();
  if (raw.includes("/")) {
    const withoutQuery = raw.split(/[?#]/)[0];
    const segments = withoutQuery.split("/").filter(Boolean);
    return (segments.pop() ?? "").toUpperCase();
  }
  return raw.toUpperCase();
}

function loadReceipt(receiptId: string): ReceiptJoinedRow | undefined {
  return queryOne<ReceiptJoinedRow>(`${RECEIPT_SELECT} WHERE r.id = ?`, receiptId);
}

function toReceiptView(row: ReceiptJoinedRow): ReceiptView {
  return {
    id: row.id,
    invoiceId: row.invoice_id,
    merchantId: row.merchant_id,
    merchantName: row.merchant_name,
    itemDescription: row.item_description,
    amountKobo: row.amount_kobo,
    paymentRail: row.payment_rail,
    payerName: row.payer_name,
    status: row.invoice_status,
    timestamp: row.issued_at,
    algorithm: row.algorithm,
    keyId: row.key_id,
    canonicalPayload: row.canonical_payload,
    signature: row.mldsa_signature,
    signatureTruncated: truncateMiddle(row.mldsa_signature, 22, 14),
  };
}

export function getReceiptView(receiptIdInput: string): ReceiptView {
  const receiptId = normalizeReceiptId(receiptIdInput);
  const row = loadReceipt(receiptId);
  if (!row) throw new AppError("Receipt not found", 404, "receipt_not_found");
  return toReceiptView(row);
}

function baseResult(row: ReceiptJoinedRow, payload: Partial<ReceiptPayload>): ReceiptVerification {
  return {
    found: true,
    valid: false,
    tampered: false,
    receiptId: row.id,
    invoiceId: row.invoice_id,
    merchant: row.merchant_name,
    itemDescription: row.item_description,
    amountKobo: typeof payload.amountKobo === "number" ? payload.amountKobo : row.amount_kobo,
    paymentRail: row.payment_rail,
    payerName: row.payer_name,
    timestamp: row.issued_at,
    algorithm: row.algorithm,
    keyId: row.key_id,
    signatureTruncated: truncateMiddle(row.mldsa_signature, 22, 14),
  };
}

/**
 * Recompute the canonical payload, verify the ML-DSA-65 signature against the
 * active public key and cross-check every field against the settled invoice.
 * Passing tamperedAmountKobo demonstrates that an edited amount fails.
 */
export function verifyReceipt(
  receiptIdInput: string,
  options: { tamperedAmountKobo?: number | null } = {},
): ReceiptVerification {
  const receiptId = normalizeReceiptId(receiptIdInput);
  if (!receiptId) {
    return { found: false, valid: false, tampered: false, receiptId: "", reason: "Enter a receipt ID to verify." };
  }
  const row = loadReceipt(receiptId);
  if (!row) {
    return {
      found: false,
      valid: false,
      tampered: false,
      receiptId,
      reason: "No receipt exists with this ID.",
    };
  }

  let parsed: ReceiptPayload;
  try {
    parsed = JSON.parse(row.canonical_payload) as ReceiptPayload;
  } catch {
    return { ...baseResult(row, {}), reason: "Stored receipt payload is not valid JSON." };
  }

  const canonicalStored = canonicalJson(parsed);
  const fieldsMatch =
    parsed.receiptId === row.id &&
    parsed.invoiceId === row.invoice_id &&
    parsed.amountKobo === row.amount_kobo &&
    parsed.merchant === row.merchant_name &&
    parsed.status === "SETTLED" &&
    parsed.timestamp === row.issued_at &&
    row.invoice_status === "SETTLED";
  const canonicalMatches = canonicalStored === row.canonical_payload;
  const signatureValid = verifyCanonicalPayload(row.canonical_payload, row.mldsa_signature);

  if (options.tamperedAmountKobo !== undefined && options.tamperedAmountKobo !== null) {
    const editedAmount = options.tamperedAmountKobo;
    if (!Number.isSafeInteger(editedAmount) || editedAmount <= 0) {
      return { ...baseResult(row, parsed), reason: "Edited amount must be a positive Naira amount." };
    }
    const editedPayload: ReceiptPayload = { ...parsed, amountKobo: editedAmount };
    const editedCanonical = canonicalJson(editedPayload);
    const editedSignatureValid = verifyCanonicalPayload(editedCanonical, row.mldsa_signature);
    const edited = editedAmount !== parsed.amountKobo;
    const valid = signatureValid && fieldsMatch && canonicalMatches && editedSignatureValid && !edited;
    return {
      ...baseResult(row, editedPayload),
      valid,
      tampered: !valid && edited,
      testMode: true,
      amountKobo: editedAmount,
      reason: valid
        ? undefined
        : edited
          ? "Amount was edited after signing. The ML-DSA-65 signature does not match this payload."
          : "ML-DSA-65 signature check failed.",
    };
  }

  if (!fieldsMatch) {
    return { ...baseResult(row, parsed), reason: "Receipt fields do not match the settled invoice record." };
  }
  if (!canonicalMatches) {
    return { ...baseResult(row, parsed), reason: "Stored receipt payload was not in canonical form." };
  }
  if (!signatureValid) {
    return { ...baseResult(row, parsed), reason: "ML-DSA-65 signature check failed. The receipt was edited after signing." };
  }
  return { ...baseResult(row, parsed), valid: true, tampered: false };
}

export function receiptShareText(view: ReceiptView): string {
  return [
    `Kova receipt ${view.id}`,
    `${view.merchantName} — ${view.itemDescription}`,
    `${formatLagosDateTime(view.timestamp)}`,
    `Verify: ${verifyUrl(view.id)}`,
  ].join("\n");
}
