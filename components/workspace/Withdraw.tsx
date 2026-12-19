"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, broadcastUser, messageOf } from "@/lib/client";
import { formatLagosDateTime } from "@/lib/format";
import { payoutStatusLabel } from "@/lib/labels";
import { formatKobo, MIN_WITHDRAWAL_KOBO, parseNairaToKobo } from "@/lib/money";
import type { Bank, PayoutView, PublicUser } from "@/lib/types";
import { PaymentSlip } from "./PaymentSlip";
import { CopyButton, Heading, Icon, ModeTag, Notice, Rows, useJob } from "./Ui";

type PayoutsResponse = { payouts: PayoutView[]; sandbox: boolean };
type ResolvedAccount = {
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  sandbox: boolean;
};
type WithdrawalResponse = { payout: PayoutView; sandbox: boolean };

export default function Withdraw({ initialUser }: { initialUser: PublicUser }) {
  const [user, setUser] = useState(initialUser);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [payouts, setPayouts] = useState<PayoutView[]>([]);
  const [sandbox, setSandbox] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [bankCode, setBankCode] = useState(initialUser.bankCode || "");
  const [accountNumber, setAccountNumber] = useState(initialUser.accountNumber || "");
  const [resolved, setResolved] = useState<ResolvedAccount | null>(null);
  const [amount, setAmount] = useState("");
  const [lastPayout, setLastPayout] = useState<PayoutView | null>(null);
  const resolveJob = useJob();
  const withdrawJob = useJob();

  const refresh = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setLoadError("");
    try {
      const [bankList, payoutList, me] = await Promise.all([
        api<{ banks: Bank[] }>("/api/banks"),
        api<PayoutsResponse>("/api/payouts"),
        api<{ user: PublicUser | null }>("/api/auth/me"),
      ]);
      setBanks(bankList.banks);
      setPayouts(payoutList.payouts);
      setSandbox(payoutList.sandbox);
      if (me.user) {
        setUser(me.user);
        broadcastUser(me.user);
      }
    } catch (reason) {
      if (!silent) setLoadError(messageOf(reason));
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (sandbox || !payouts.some((payout) => payout.status === "PROCESSING")) return;
    const timer = setInterval(() => void refresh(true), 6000);
    return () => clearInterval(timer);
  }, [payouts, sandbox, refresh]);

  async function resolveAccount() {
    const digits = accountNumber.replace(/\D/g, "");
    if (!bankCode) throw new Error("Choose your bank first.");
    if (!/^\d{10}$/.test(digits)) throw new Error("Enter a 10-digit NUBAN account number.");
    const result = await api<ResolvedAccount>("/api/banks/resolve", {
      bankCode,
      accountNumber: digits,
    });
    setResolved(result);
  }

  async function withdraw() {
    if (!resolved) throw new Error("Resolve the destination account before withdrawing.");
    parseNairaToKobo(amount);
    const result = await api<WithdrawalResponse>("/api/payouts", {
      amountNaira: amount.trim(),
      bankCode: resolved.bankCode,
      accountNumber: resolved.accountNumber,
    });
    setLastPayout(result.payout);
    setPayouts((current) => [result.payout, ...current.filter((row) => row.id !== result.payout.id)]);
    setAmount("");
    setResolved(null);
    await refresh(true);
  }

  const currentLastPayout = lastPayout
    ? payouts.find((payout) => payout.id === lastPayout.id) ?? lastPayout
    : null;

  return (
    <>
      <header className="desk-home-head">
        <h1>Withdraw to bank</h1>
        <ModeTag>{sandbox ? "Sandbox rail" : "Paystack rail"}</ModeTag>
      </header>

      <div className="desk-library">
        <PaymentSlip
          kind="transfer"
          title="Kova Naira balance"
          detail="Available for withdrawal"
          amount={formatKobo(user.walletBalanceKobo)}
          status={sandbox ? "Sandbox" : "Live"}
        >
          <Rows
            rows={[
              ["Destination", resolved ? resolved.bankName : "Not selected"],
              ["Account name", resolved ? resolved.accountName : "Resolve to confirm"],
              ["Minimum withdrawal", formatKobo(MIN_WITHDRAWAL_KOBO)],
            ]}
          />
          {sandbox && (
            <Notice>
              Sandbox mode: Paystack keys are not configured, so withdrawals settle instantly without
              moving real money.
            </Notice>
          )}
          <Link className="wk-text-link" href="/dashboard">
            Back to dashboard
          </Link>
        </PaymentSlip>

        <form
          className="desk-paper wk-stack"
          onSubmit={(event) => {
            event.preventDefault();
            void withdrawJob.run(withdraw);
          }}
        >
          <div className="desk-paper-head">
            <span>Destination account</span>
            <span>NUBAN</span>
          </div>
          <label className="wk-field">
            Nigerian bank
            <select
              required
              value={bankCode}
              disabled={loading || withdrawJob.busy}
              onChange={(event) => {
                setBankCode(event.target.value);
                setResolved(null);
                setLastPayout(null);
              }}
            >
              <option value="">Select a bank</option>
              {banks.map((bank) => (
                <option key={bank.code} value={bank.code}>
                  {bank.name}
                </option>
              ))}
            </select>
          </label>
          <label className="wk-field">
            Account number
            <input
              required
              inputMode="numeric"
              autoComplete="off"
              maxLength={10}
              placeholder="0123456789"
              value={accountNumber}
              disabled={withdrawJob.busy}
              onChange={(event) => {
                setAccountNumber(event.target.value.replace(/\D/g, "").slice(0, 10));
                setResolved(null);
                setLastPayout(null);
              }}
            />
          </label>
          <div className="wk-actions">
            <button
              type="button"
              className="wk-btn quiet"
              disabled={resolveJob.busy || withdrawJob.busy || !bankCode || accountNumber.length !== 10}
              onClick={() => void resolveJob.run(resolveAccount)}
            >
              <Icon name="search" />
              {resolveJob.busy ? "Resolving..." : "Resolve account"}
            </button>
            {resolved && <CopyButton value={resolved.accountNumber} label="Copy account" />}
          </div>
          {resolveJob.error && <Notice error>{resolveJob.error}</Notice>}
          {resolved && (
            <div className="wk-note">
              <strong>{resolved.accountName}</strong>
              <br />
              {resolved.bankName} · {resolved.accountNumber}
              {resolved.sandbox ? " · sandbox resolution" : ""}
            </div>
          )}
          <label className="wk-field">
            Amount in Naira
            <input
              required
              inputMode="decimal"
              autoComplete="off"
              placeholder="20,000"
              value={amount}
              disabled={withdrawJob.busy}
              onChange={(event) => setAmount(event.target.value)}
            />
          </label>
          <div className="desk-presets" aria-label="Quick withdrawal amounts">
            {[5000, 10000, 20000].map((value) => (
              <button
                key={value}
                type="button"
                disabled={withdrawJob.busy}
                onClick={() => setAmount(String(value))}
              >
                {formatKobo(value * 100, { decimals: false })}
              </button>
            ))}
          </div>
          {withdrawJob.error && <Notice error>{withdrawJob.error}</Notice>}
          {currentLastPayout && (
            <Notice error={currentLastPayout.status === "FAILED"}>
              Withdrawal {currentLastPayout.id} is {payoutStatusLabel(currentLastPayout.status).toLowerCase()}:{" "}
              {formatKobo(currentLastPayout.amountKobo)} to {currentLastPayout.bankName}.
              {currentLastPayout.failureReason ? ` ${currentLastPayout.failureReason}` : ""}
            </Notice>
          )}
          <button className="wk-btn primary desk-wide" type="submit" disabled={withdrawJob.busy || loading}>
            {withdrawJob.busy ? "Withdrawing..." : "Withdraw to bank"}
            <Icon name="wallet" />
          </button>
          <p className="desk-footnote">
            Your balance is debited atomically before the bank transfer is recorded.
          </p>
        </form>
      </div>

      <section className="desk-book wk-lower" aria-labelledby="payout-history-title">
        <div className="desk-shelf-head">
          <h2 id="payout-history-title">Payout history</h2>
          <button type="button" className="desk-link" onClick={() => void refresh(true)}>
            Refresh
          </button>
        </div>
        {loading ? (
          <Notice>Reading withdrawals...</Notice>
        ) : loadError ? (
          <Notice error>{loadError}</Notice>
        ) : payouts.length === 0 ? (
          <div className="desk-empty">
            <span className="desk-empty-glyph">
              <Icon name="wallet" size={28} />
            </span>
            <div>
              <strong>No withdrawals yet</strong>
              <p>Withdraw your settled Naira balance to a Nigerian bank account.</p>
            </div>
          </div>
        ) : (
          <ul className="desk-list desk-events">
            {payouts.map((payout) => (
              <li key={payout.id}>
                <div className="desk-row">
                  <span className="desk-row-icon">
                    <Icon name={payout.status === "FAILED" ? "close" : "wallet"} />
                  </span>
                  <span>
                    <strong>{payout.bankName}</strong>
                    <small>
                      {payout.accountName} · •••• {payout.accountNumber.slice(-4)} · {payout.id} ·{" "}
                      {formatLagosDateTime(payout.createdAt)}
                    </small>
                    {payout.failureReason && <small>{payout.failureReason}</small>}
                  </span>
                  <b>
                    {formatKobo(payout.amountKobo, { decimals: false })}
                    <small>{payoutStatusLabel(payout.status)}</small>
                  </b>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
