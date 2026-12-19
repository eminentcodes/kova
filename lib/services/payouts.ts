import type { DatabaseSync } from "node:sqlite";
import { nowIso } from "../format";
import { AppError } from "../errors";
import { newPayoutId, randomToken } from "../ids";
import { formatKobo, MIN_WITHDRAWAL_KOBO } from "../money";
import { queryAll, queryOne, withTransaction } from "../db";
import { paystackConfigured, createTransferRecipient, initiateTransfer, verifyTransfer } from "../paystack";
import { resolveBankAccount } from "../banks";
import type { PayoutRow, PayoutView, UserRow } from "../types";

export interface WithdrawalInput {
  amountKobo: number;
  bankCode: string;
  accountNumber: string;
}

export interface WithdrawalResult {
  payout: PayoutView;
  sandbox: boolean;
}

export function toPayoutView(row: PayoutRow): PayoutView {
  return {
    id: row.id,
    amountKobo: row.amount_kobo,
    bankCode: row.bank_code,
    bankName: row.bank_name,
    accountNumber: row.account_number,
    accountName: row.account_name,
    transferRef: row.transfer_ref,
    transferCode: row.transfer_code,
    status: row.status,
    failureReason: row.failure_reason,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getPayoutRow(id: string): PayoutRow | undefined {
  return queryOne<PayoutRow>("SELECT * FROM payouts WHERE id = ?", id);
}

function getPayoutView(id: string): PayoutView {
  const row = getPayoutRow(id);
  if (!row) throw new AppError("Withdrawal not found", 404, "payout_not_found");
  return toPayoutView(row);
}

function uniquePayoutId(db: DatabaseSync): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const id = newPayoutId();
    if (!db.prepare("SELECT 1 AS found FROM payouts WHERE id = ?").get(id)) return id;
  }
  throw new AppError("Could not allocate a withdrawal ID. Try again.", 500, "id_allocation_failed");
}

export function listPayouts(merchantId: string, limit = 30): PayoutView[] {
  const rows = queryAll<PayoutRow>(
    "SELECT * FROM payouts WHERE merchant_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?",
    merchantId,
    limit,
  );
  return rows.map(toPayoutView);
}

export async function requestWithdrawal(merchantId: string, input: WithdrawalInput): Promise<WithdrawalResult> {
  const merchant = queryOne<UserRow>("SELECT * FROM users WHERE id = ?", merchantId);
  if (!merchant) throw new AppError("Account not found", 404, "user_not_found");
  if (merchant.role !== "MERCHANT") {
    throw new AppError("Only merchant accounts can withdraw", 403, "merchant_only");
  }
  if (!Number.isSafeInteger(input.amountKobo) || input.amountKobo < MIN_WITHDRAWAL_KOBO) {
    throw new AppError(`Minimum withdrawal is ${formatKobo(MIN_WITHDRAWAL_KOBO)}`, 400, "invalid_amount");
  }
  if (merchant.wallet_balance_kobo < input.amountKobo) {
    throw new AppError(
      `Insufficient available balance. You can withdraw up to ${formatKobo(merchant.wallet_balance_kobo)}.`,
      400,
      "insufficient_funds",
    );
  }

  const resolved = await resolveBankAccount(input.bankCode, input.accountNumber);

  const payoutId = withTransaction((db) => {
    const current = db.prepare("SELECT * FROM users WHERE id = ?").get(merchantId) as unknown as UserRow | undefined;
    if (!current) throw new AppError("Account not found", 404, "user_not_found");
    if (current.wallet_balance_kobo < input.amountKobo) {
      throw new AppError(
        `Insufficient available balance. You can withdraw up to ${formatKobo(current.wallet_balance_kobo)}.`,
        400,
        "insufficient_funds",
      );
    }
    const debit = db
      .prepare(
        "UPDATE users SET wallet_balance_kobo = wallet_balance_kobo - ? WHERE id = ? AND wallet_balance_kobo >= ?",
      )
      .run(input.amountKobo, merchantId, input.amountKobo);
    if (Number(debit.changes) !== 1) {
      throw new AppError("Insufficient available balance for this withdrawal", 400, "insufficient_funds");
    }
    const id = uniquePayoutId(db);
    const timestamp = nowIso();
    db.prepare(
      `INSERT INTO payouts (
        id, merchant_id, amount_kobo, bank_code, bank_name, account_number, account_name,
        transfer_ref, transfer_code, status, failure_reason, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, NULL, 'PROCESSING', NULL, ?, ?)`,
    ).run(
      id,
      merchantId,
      input.amountKobo,
      resolved.bankCode,
      resolved.bankName,
      resolved.accountNumber,
      resolved.accountName,
      timestamp,
      timestamp,
    );
    return id;
  });

  if (!paystackConfigured()) {
    withTransaction((db) => {
      db.prepare(
        "UPDATE payouts SET status = 'SUCCESS', transfer_ref = ?, updated_at = ? WHERE id = ? AND status = 'PROCESSING'",
      ).run(`SBX-${payoutId}`, nowIso(), payoutId);
    });
    return { payout: getPayoutView(payoutId), sandbox: true };
  }

  try {
    const transferReference = `KOVA-${payoutId}-${randomToken(3).toUpperCase()}`;
    const recipient = await createTransferRecipient({
      name: resolved.accountName,
      accountNumber: resolved.accountNumber,
      bankCode: resolved.bankCode,
    });
    const transfer = await initiateTransfer({
      amountKobo: input.amountKobo,
      recipientCode: recipient.recipientCode,
      reason: `Kova payout ${payoutId}`,
      reference: transferReference,
    });
    const reference = transfer.reference || transferReference;
    withTransaction((db) => {
      db.prepare("UPDATE payouts SET transfer_ref = ?, transfer_code = ?, updated_at = ? WHERE id = ?").run(
        reference,
        transfer.transferCode || null,
        nowIso(),
        payoutId,
      );
    });
    const status = transfer.status.toLowerCase();
    if (status === "success" || status === "completed") {
      markPayoutSuccess(reference, transfer.transferCode);
    } else if (["failed", "abandoned", "reversed"].includes(status)) {
      markPayoutFailed(reference, `Paystack transfer ${status}`);
    } else if (status === "otp") {
      console.warn("[kova:paystack] transfer requires OTP finalization", payoutId, transfer.transferCode);
    }
    return { payout: getPayoutView(payoutId), sandbox: false };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Transfer failed";
    markPayoutFailed(payoutId, message);
    throw new AppError(
      `Withdrawal could not be started: ${message}. Your Kova balance has been restored.`,
      502,
      "payout_failed",
    );
  }
}

export async function syncPendingPayouts(merchantId: string, limit = 5): Promise<void> {
  if (!paystackConfigured()) return;
  const pending = queryAll<PayoutRow>(
    `SELECT * FROM payouts
     WHERE merchant_id = ? AND status = 'PROCESSING' AND transfer_ref IS NOT NULL
     ORDER BY created_at DESC LIMIT ?`,
    merchantId,
    limit,
  );
  for (const payout of pending) {
    const reference = payout.transfer_ref;
    if (!reference) continue;
    try {
      const verified = await verifyTransfer(reference);
      if (verified.amountKobo > 0 && verified.amountKobo !== payout.amount_kobo) {
        console.warn("[kova:paystack] payout amount mismatch", {
          payoutId: payout.id,
          expected: payout.amount_kobo,
          received: verified.amountKobo,
        });
        continue;
      }
      const status = verified.status.toLowerCase();
      if (status === "success" || status === "completed") {
        markPayoutSuccess(verified.reference || reference, verified.transferCode || payout.transfer_code);
      } else if (["failed", "abandoned", "reversed"].includes(status)) {
        markPayoutFailed(verified.reference || reference, verified.failures || verified.reason || `Paystack transfer ${status}`);
      }
    } catch (error) {
      console.warn("[kova:paystack] payout sync failed", payout.id, error instanceof Error ? error.message : error);
    }
  }
}

function findPayoutByRef(db: DatabaseSync, reference: string): PayoutRow | undefined {
  return db
    .prepare(
      `SELECT * FROM payouts
       WHERE id = ? OR transfer_ref = ? OR transfer_code = ?
       ORDER BY CASE WHEN id = ? THEN 0 ELSE 1 END
       LIMIT 1`,
    )
    .get(reference, reference, reference, reference) as unknown as PayoutRow | undefined;
}

export function markPayoutSuccess(reference: string, transferCode?: string | null): boolean {
  const ref = String(reference ?? "").trim();
  if (!ref) return false;
  return withTransaction((db) => {
    const payout = findPayoutByRef(db, ref);
    if (!payout) return false;
    if (payout.status === "SUCCESS") return true;
    if (payout.status !== "PROCESSING") return false;
    db.prepare(
      `UPDATE payouts
       SET status = 'SUCCESS', transfer_code = COALESCE(?, transfer_code), failure_reason = NULL, updated_at = ?
       WHERE id = ?`,
    ).run(transferCode ?? null, nowIso(), payout.id);
    return true;
  });
}

export function markPayoutFailed(reference: string, reasonInput?: string | null): boolean {
  const ref = String(reference ?? "").trim();
  if (!ref) return false;
  const reason = (reasonInput || "Bank transfer failed").trim().slice(0, 200);
  return withTransaction((db) => {
    const payout = findPayoutByRef(db, ref);
    if (!payout) return false;
    if (payout.status !== "PROCESSING") return false;
    db.prepare(
      "UPDATE payouts SET status = 'FAILED', failure_reason = ?, updated_at = ? WHERE id = ?",
    ).run(reason, nowIso(), payout.id);
    db.prepare("UPDATE users SET wallet_balance_kobo = wallet_balance_kobo + ? WHERE id = ?").run(
      payout.amount_kobo,
      payout.merchant_id,
    );
    return true;
  });
}
