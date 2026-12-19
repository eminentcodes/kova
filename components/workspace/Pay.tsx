"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, broadcastUser, messageOf } from "@/lib/client";
import { formatKobo } from "@/lib/money";
import type { InvoiceView, PublicUser } from "@/lib/types";
import { PaymentSlip } from "./PaymentSlip";
import { CopyButton, Heading, Icon, Notice, Rows, ShareLink, useJob } from "./Ui";

type SandboxAccount = {
  bankName: string;
  accountNumber: string;
  accountName: string;
  reference: string;
};

type InvoiceResponse = {
  invoice: InvoiceView;
  payUrl: string;
  qrDataUrl: string;
  receiptUrl: string | null;
  verifyUrl: string | null;
  sandbox: boolean;
  sandboxAccount: SandboxAccount | null;
};

type InitializeResponse =
  | { sandbox: true; invoiceId: string; sandboxAccount: SandboxAccount; message: string }
  | { sandbox: false; authorizationUrl: string; reference: string };

type SettlementResponse = {
  status: string;
  receiptId: string;
  alreadySettled?: boolean;
  receiptPath: string;
  verifyPath: string;
};

export default function Pay({ id }: { id: string }) {
  const [data, setData] = useState<InvoiceResponse | null>(null);
  const [me, setMe] = useState<PublicUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState<"wallet" | "bank">("wallet");
  const [payerName, setPayerName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [sandboxOverride, setSandboxOverride] = useState<SandboxAccount | null>(null);
  const [liveCheckout, setLiveCheckout] = useState<{ authorizationUrl: string; reference: string } | null>(null);
  const [settlement, setSettlement] = useState<{ receiptPath: string; verifyPath: string } | null>(null);
  const [callbackRef, setCallbackRef] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyNote, setVerifyNote] = useState("");
  const verifiedRef = useRef(false);
  const payJob = useJob();
  const bankJob = useJob();
  const topupJob = useJob();

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setLoadError("");
      try {
        const [invoiceData, meData] = await Promise.all([
          api<InvoiceResponse>(`/api/invoices/${encodeURIComponent(id)}`),
          api<{ user: PublicUser | null }>("/api/auth/me"),
        ]);
        setData(invoiceData);
        setMe(meData.user);
        if (meData.user) {
          setPayerName((current) => current || meData.user?.fullName || "");
          broadcastUser(meData.user);
        }
        if (!silent && meData.user?.role !== "BUYER") setTab("bank");
      } catch (reason) {
        if (!silent) setLoadError(messageOf(reason));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const reference = params.get("reference") || params.get("trxref");
    if (!reference) return;
    setCallbackRef(reference);
    window.history.replaceState({}, "", window.location.pathname);
  }, []);

  useEffect(() => {
    if (!callbackRef || !data || data.invoice.status !== "PENDING" || data.sandbox) return;
    if (verifiedRef.current) return;
    verifiedRef.current = true;
    setVerifying(true);
    setVerifyNote("");
    void (async () => {
      try {
        const result = await api<
          SettlementResponse | { status: string; settled: false; message?: string }
        >("/api/payments/verify", { invoiceId: id, reference: callbackRef });
        if ("receiptId" in result) {
          setSettlement({ receiptPath: result.receiptPath, verifyPath: result.verifyPath });
        } else {
          setVerifyNote(result.message || "Paystack has not confirmed this payment yet. Waiting for confirmation...");
        }
      } catch (reason) {
        setVerifyNote(messageOf(reason));
      } finally {
        setVerifying(false);
        await load(true);
      }
    })();
  }, [callbackRef, data, id, load]);

  useEffect(() => {
    if (!data || data.invoice.status !== "PENDING") return;
    const timer = setInterval(() => void load(true), 6000);
    const onFocus = () => void load(true);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [data, load]);

  async function refreshMe() {
    const result = await api<{ user: PublicUser | null }>("/api/auth/me");
    setMe(result.user);
    if (result.user) broadcastUser(result.user);
  }

  async function payWithWallet() {
    if (!data) return;
    const result = await api<SettlementResponse>(
      `/api/invoices/${encodeURIComponent(id)}/pay`,
      {},
    );
    setSettlement({ receiptPath: result.receiptPath, verifyPath: result.verifyPath });
    setData((current) =>
      current
        ? {
            ...current,
            invoice: {
              ...current.invoice,
              status: "SETTLED",
              paymentRail: "KOVA_WALLET",
              receiptId: result.receiptId,
            },
          }
        : current,
    );
    await Promise.all([load(true), refreshMe()]);
  }

  async function topUp() {
    const result = await api<{ user: PublicUser }>("/api/wallet/topup", {});
    setMe(result.user);
    broadcastUser(result.user);
  }

  async function startBankCheckout() {
    if (!data) return;
    const result = await api<InitializeResponse>("/api/payments/initialize", {
      invoiceId: data.invoice.id,
      payerName: payerName.trim() || "Bank transfer guest",
      email: email.trim() || undefined,
      phoneNumber: phoneNumber.trim() || undefined,
    });
    if (result.sandbox) {
      setSandboxOverride(result.sandboxAccount);
    } else {
      setLiveCheckout({ authorizationUrl: result.authorizationUrl, reference: result.reference });
    }
  }

  async function confirmSandbox() {
    if (!data) return;
    const result = await api<SettlementResponse>("/api/payments/sandbox-confirm", {
      invoiceId: data.invoice.id,
      payerName: payerName.trim() || "Bank transfer guest",
      phoneNumber: phoneNumber.trim() || undefined,
    });
    setSettlement({ receiptPath: result.receiptPath, verifyPath: result.verifyPath });
    await load(true);
  }

  if (loading && !data) {
    return (
      <>
        <Heading title="Customer checkout" intro="Loading the verified payment request..." />
        <Notice>Reading checkout...</Notice>
      </>
    );
  }

  if (loadError || !data) {
    return (
      <>
        <Heading title="Customer checkout" intro="Check the merchant and amount before paying." />
        <Notice error>{loadError || "This payment link could not be loaded."}</Notice>
        <div className="wk-actions wk-lower">
          <Link className="wk-btn quiet" href="/">
            Back to Kova
          </Link>
        </div>
      </>
    );
  }

  const { invoice } = data;
  const settled = invoice.status === "SETTLED" && Boolean(invoice.receiptId);
  const receiptPath = settlement?.receiptPath || (invoice.receiptId ? `/receipt/${invoice.receiptId}` : null);
  const verifyPath = settlement?.verifyPath || (invoice.receiptId ? `/verify/${invoice.receiptId}` : null);
  const sandboxAccount = sandboxOverride || (data.sandbox ? data.sandboxAccount : null);
  const isOwnInvoice = Boolean(me && me.id === invoice.merchantId);
  const shortfallKobo = me ? Math.max(0, invoice.amountKobo - me.walletBalanceKobo) : 0;

  return (
    <>
      <Heading
        title="Customer checkout"
        intro={settled ? "This payment is settled. Open the signed receipt for proof." : "Check the business, item and locked Naira total before paying."}
        tag={settled ? "Settled" : "Payment request"}
      />

      <PaymentSlip
        kind="checkout"
        title={invoice.merchantName}
        detail={invoice.itemDescription}
        amount={formatKobo(invoice.amountKobo)}
        status={settled ? "Paid" : "Pending"}
      >
        <Rows
          rows={[
            ["Invoice", invoice.id],
            ["Verified business", invoice.merchantName],
            ["Item", invoice.itemDescription],
            ["Locked Naira total", formatKobo(invoice.amountKobo)],
          ]}
        />

        {settled ? (
          <>
            <Notice>
              Payment settled and signed. Receipt {invoice.receiptId} is ready to share or verify.
            </Notice>
            <div className="wk-actions">
              {receiptPath && (
                <Link className="wk-btn primary" href={receiptPath}>
                  <Icon name="ticket" />
                  Open receipt
                </Link>
              )}
              {verifyPath && (
                <Link className="wk-btn quiet" href={verifyPath}>
                  <Icon name="seal" />
                  Verify receipt
                </Link>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="desk-presets" role="tablist" aria-label="Payment methods">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "wallet"}
                aria-pressed={tab === "wallet"}
                onClick={() => setTab("wallet")}
              >
                Kova Wallet
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "bank"}
                aria-pressed={tab === "bank"}
                onClick={() => setTab("bank")}
              >
                Bank transfer / Card
              </button>
            </div>

            {tab === "wallet" && (
              <section className="desk-paper wk-stack" role="tabpanel" aria-label="Pay with Kova Wallet">
                {!me ? (
                  <>
                    <Notice>
                      Sign in to pay instantly from a funded Kova Wallet, or use the bank transfer tab as a
                      guest.
                    </Notice>
                    <div className="wk-actions">
                      <Link className="wk-btn primary" href="/login">
                        Sign in
                      </Link>
                      <Link className="wk-btn quiet" href="/signup">
                        Create account
                      </Link>
                    </div>
                  </>
                ) : isOwnInvoice ? (
                  <Notice error>
                    This is your own invoice. Share the payment link or switch to a buyer account to pay.
                  </Notice>
                ) : (
                  <>
                    <Rows
                      rows={[
                        ["Your Kova balance", formatKobo(me.walletBalanceKobo)],
                        ["Amount due", formatKobo(invoice.amountKobo)],
                      ]}
                    />
                    {shortfallKobo > 0 && (
                      <Notice error>
                        Your balance is short by {formatKobo(shortfallKobo)}. Top up the demo wallet or pay by
                        bank transfer.
                      </Notice>
                    )}
                    {payJob.error && <Notice error>{payJob.error}</Notice>}
                    {topupJob.error && <Notice error>{topupJob.error}</Notice>}
                    <div className="wk-actions">
                      <button
                        className="wk-btn primary"
                        type="button"
                        disabled={payJob.busy || shortfallKobo > 0}
                        onClick={() => void payJob.run(payWithWallet)}
                      >
                        <Icon name="wallet" />
                        {payJob.busy ? "Paying..." : `Pay ${formatKobo(invoice.amountKobo)} now`}
                      </button>
                      {shortfallKobo > 0 && (
                        <button
                          className="wk-btn quiet"
                          type="button"
                          disabled={topupJob.busy}
                          onClick={() => void topupJob.run(topUp)}
                        >
                          {topupJob.busy ? "Topping up..." : "Top up ₦50,000 demo wallet"}
                        </button>
                      )}
                    </div>
                    <p className="wk-help">
                      Wallet settlement is atomic and instant. A signed ML-DSA-65 receipt is issued as soon as
                      the payment clears.
                    </p>
                  </>
                )}
              </section>
            )}

            {tab === "bank" && (
              <section className="desk-paper wk-stack" role="tabpanel" aria-label="Pay by bank transfer or card">
                <label className="wk-field">
                  Name on receipt (optional)
                  <input
                    value={payerName}
                    onChange={(event) => setPayerName(event.target.value)}
                    placeholder="Proxy payer or customer name"
                    maxLength={80}
                    disabled={bankJob.busy}
                  />
                </label>
                <label className="wk-field">
                  WhatsApp number for receipt (optional)
                  <input
                    value={phoneNumber}
                    onChange={(event) => setPhoneNumber(event.target.value)}
                    placeholder="0803 000 0001"
                    inputMode="tel"
                    autoComplete="tel"
                    maxLength={20}
                    disabled={bankJob.busy}
                  />
                </label>
                {!data.sandbox && (
                  <label className="wk-field">
                    Email for Paystack receipt (optional)
                    <input
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="buyer@example.com"
                      type="email"
                      autoComplete="email"
                      maxLength={120}
                      disabled={bankJob.busy}
                    />
                  </label>
                )}
                {verifying && <Notice>Confirming your Paystack payment and signing the receipt...</Notice>}
                {verifyNote && <Notice error>{verifyNote}</Notice>}

                {sandboxAccount ? (
                  <>
                    <Rows
                      rows={[
                        ["Bank", sandboxAccount.bankName],
                        ["Account number", sandboxAccount.accountNumber],
                        ["Account name", sandboxAccount.accountName],
                        ["Reference", sandboxAccount.reference],
                      ]}
                    />
                    <Notice>
                      Sandbox bank rail active. No real bank transfer is needed; confirm below to simulate the
                      settlement webhook and issue the signed receipt.
                    </Notice>
                    {bankJob.error && <Notice error>{bankJob.error}</Notice>}
                    <div className="wk-actions">
                      <button
                        className="wk-btn primary"
                        type="button"
                        disabled={bankJob.busy}
                        onClick={() => void bankJob.run(confirmSandbox)}
                      >
                        <Icon name="tick" />
                        {bankJob.busy ? "Confirming..." : "Simulate bank confirmation"}
                      </button>
                      <CopyButton value={sandboxAccount.accountNumber} label="Copy account number" />
                    </div>
                  </>
                ) : liveCheckout ? (
                  <>
                    <Notice>
                      Paystack checkout is ready for reference {liveCheckout.reference}. Continue to the secure
                      checkout, then return here. Kova verifies the payment and opens your signed receipt
                      automatically.
                    </Notice>
                    <a
                      className="wk-btn primary"
                      href={liveCheckout.authorizationUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Continue to bank transfer / card
                      <Icon name="northeast" />
                    </a>
                  </>
                ) : (
                  <>
                    <p className="wk-help">
                      Pay with a Nigerian bank transfer, debit card or USSD. No Kova account is needed for a
                      guest payer.
                    </p>
                    {bankJob.error && <Notice error>{bankJob.error}</Notice>}
                    <button
                      className="wk-btn primary"
                      type="button"
                      disabled={bankJob.busy}
                      onClick={() => void bankJob.run(startBankCheckout)}
                    >
                      <Icon name="arrow" />
                      {bankJob.busy ? "Starting checkout..." : "Continue to bank transfer / card"}
                    </button>
                  </>
                )}
              </section>
            )}

            <div className="wk-actions wk-lower">
              <ShareLink
                url={data.payUrl}
                title={`Pay ${invoice.merchantName}`}
                text={`Pay ${formatKobo(invoice.amountKobo)} for ${invoice.itemDescription} on Kova`}
                label="Share payment link"
                variant="quiet"
              />
              <CopyButton value={data.payUrl} label="Copy link" />
            </div>
          </>
        )}
      </PaymentSlip>
    </>
  );
}
