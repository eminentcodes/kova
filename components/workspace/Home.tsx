"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { FieldIcon } from "@/components/site/FieldIcon";
import { api, broadcastUser, messageOf } from "@/lib/client";
import { formatKobo, parseNairaToKobo } from "@/lib/money";
import type { InvoiceView, PublicUser } from "@/lib/types";
import { Banknote } from "./DeskArt";
import { ActionRow } from "./Layers";
import { InvoiceLedger } from "./Ledger";
import { CopyButton, Icon, ModeTag, Notice, ShareLink, useJob } from "./Ui";

type InvoicesResponse = { role: "MERCHANT" | "BUYER"; invoices: InvoiceView[] };
type CreateInvoiceResponse = { invoice: InvoiceView; payUrl: string; qrDataUrl: string };
type WhatsAppStatus = {
  role: "MERCHANT" | "BUYER";
  whatsappLinked: boolean;
  whatsappNumber: string | null;
  whatsappLinkCode: string | null;
  whatsappDeepLink: string | null;
  botNumber: string;
  configured: boolean;
};

function extractInvoiceId(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const withoutQuery = trimmed.split(/[?#]/)[0];
  const segment = withoutQuery.includes("/")
    ? (withoutQuery.split("/").filter(Boolean).pop() ?? "")
    : withoutQuery;
  return segment.toUpperCase();
}

export default function Home({ initialUser }: { initialUser: PublicUser }) {
  const router = useRouter();
  const [user, setUser] = useState(initialUser);
  const [invoices, setInvoices] = useState<InvoiceView[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [whatsapp, setWhatsapp] = useState<WhatsAppStatus | null>(null);
  const [item, setItem] = useState("");
  const [amount, setAmount] = useState("");
  const [created, setCreated] = useState<CreateInvoiceResponse | null>(null);
  const [invoiceKey, setInvoiceKey] = useState("");
  const createJob = useJob();
  const topupJob = useJob();
  const openJob = useJob();
  const merchant = user.role === "MERCHANT";

  const refresh = useCallback(async (silent = false) => {
    if (!silent) setLoadingInvoices(true);
    setLoadError("");
    try {
      const [me, list, status] = await Promise.all([
        api<{ user: PublicUser | null }>("/api/auth/me"),
        api<InvoicesResponse>("/api/invoices"),
        api<WhatsAppStatus>("/api/whatsapp/status").catch(() => null),
      ]);
      if (me.user) {
        setUser(me.user);
        broadcastUser(me.user);
      }
      setInvoices(list.invoices);
      if (status) setWhatsapp(status);
    } catch (reason) {
      if (!silent) setLoadError(messageOf(reason));
    } finally {
      if (!silent) setLoadingInvoices(false);
    }
  }, []);

  useEffect(() => {
    setUser(initialUser);
  }, [initialUser]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(true), 6000);
    const onFocus = () => void refresh(true);
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  async function createInvoice() {
    const description = item.trim();
    if (description.length < 2) throw new Error("Describe the item in at least 2 characters.");
    parseNairaToKobo(amount);
    const result = await api<CreateInvoiceResponse>("/api/invoices", {
      itemDescription: description,
      amountNaira: amount.trim(),
    });
    setCreated(result);
    setItem("");
    setAmount("");
    setInvoices((current) => [result.invoice, ...current.filter((row) => row.id !== result.invoice.id)]);
  }

  async function topUp() {
    const result = await api<{ user: PublicUser }>("/api/wallet/topup", {});
    setUser(result.user);
    broadcastUser(result.user);
  }

  function openInvoice() {
    const id = extractInvoiceId(invoiceKey);
    if (!/^INV-[A-Z0-9-]+$/i.test(id)) {
      throw new Error("Enter an invoice ID such as INV-8492 or paste the full payment link.");
    }
    router.push(`/pay/${encodeURIComponent(id)}`);
  }

  return (
    <>
      <header className="desk-home-head">
        <h1>{merchant ? "Payments" : "Wallet"}</h1>
        <ModeTag>{merchant ? user.businessName || "Merchant desk" : "Buyer wallet"}</ModeTag>
      </header>

      <section className="desk-collect" aria-labelledby="balance-title">
        <Banknote />
        <div className="desk-copy">
          <h2 id="balance-title">{formatKobo(user.walletBalanceKobo)}</h2>
          <p>
            {merchant
              ? "Available Kova balance from settled invoices."
              : "Demo wallet balance for instant Kova checkout."}
          </p>
        </div>
        {merchant ? (
          <Link href="/dashboard/withdraw" className="desk-launch">
            Withdraw
            <FieldIcon name="arrow" size={18} />
          </Link>
        ) : (
          <button
            type="button"
            className="desk-launch"
            disabled={topupJob.busy}
            onClick={() => void topupJob.run(topUp)}
          >
            {topupJob.busy ? "Topping up..." : "Top up ₦50,000"}
          </button>
        )}
      </section>
      {topupJob.error && (
        <div className="wk-lower">
          <Notice error>{topupJob.error}</Notice>
        </div>
      )}

      {merchant ? (
        <div className="desk-shelves">
          <div className="wk-stack">
            {created ? (
              <section className="desk-paper desk-share wk-stack" aria-live="polite">
                <div className="desk-paper-head">
                  <span>{created.invoice.itemDescription}</span>
                  <ModeTag>Pending payment</ModeTag>
                </div>
                <img
                  className="wk-qr"
                  src={created.qrDataUrl}
                  width={320}
                  height={320}
                  alt="Scan to open this payment request"
                />
                <p className="wk-help">
                  {created.invoice.id} · {formatKobo(created.invoice.amountKobo)}. Show this QR in person or
                  share the link with the buyer or proxy payer.
                </p>
                <label className="wk-field">
                  Payment link
                  <input
                    value={created.payUrl}
                    readOnly
                    onFocus={(event) => event.target.select()}
                  />
                </label>
                <div className="wk-actions">
                  <CopyButton value={created.payUrl} label="Copy link" />
                  <ShareLink
                    url={created.payUrl}
                    title={`Pay ${created.invoice.merchantName}`}
                    text={`${created.invoice.itemDescription} · ${formatKobo(created.invoice.amountKobo)}`}
                    label="Share"
                  />
                  <Link className="wk-btn quiet" href={`/pay/${created.invoice.id}`}>
                    Open checkout
                    <Icon name="northeast" />
                  </Link>
                </div>
                <button className="wk-text-link" type="button" onClick={() => setCreated(null)}>
                  Create another invoice
                </button>
              </section>
            ) : (
              <form
                id="new-invoice"
                className="desk-paper wk-stack"
                onSubmit={(event) => {
                  event.preventDefault();
                  void createJob.run(createInvoice);
                }}
              >
                <div className="desk-paper-head">
                  <span>New invoice</span>
                  <span>NGN</span>
                </div>
                <label className="wk-field">
                  Item or service
                  <input
                    required
                    maxLength={120}
                    disabled={createJob.busy}
                    value={item}
                    onChange={(event) => setItem(event.target.value)}
                    placeholder="Senator Native Wear"
                  />
                </label>
                <label className="wk-field">
                  Amount in Naira
                  <span className="wk-money">
                    <span aria-hidden="true">₦</span>
                    <input
                      aria-label="Amount in Naira"
                      required
                      inputMode="decimal"
                      autoComplete="off"
                      maxLength={14}
                      disabled={createJob.busy}
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
                      placeholder="25,000"
                    />
                  </span>
                </label>
                {createJob.error && <Notice error>{createJob.error}</Notice>}
                <button className="wk-btn primary desk-wide" type="submit" disabled={createJob.busy}>
                  {createJob.busy ? "Creating..." : "Create payment request"}
                  <FieldIcon name="arrow" size={18} />
                </button>
                <p className="desk-footnote">Locks the exact Naira total and issues a private payment link.</p>
              </form>
            )}
          </div>
          <section aria-labelledby="business-title">
            <div className="desk-shelf-head">
              <h2 id="business-title">Your business</h2>
            </div>
            <ActionRow
              icon="chat"
              title={whatsapp?.whatsappLinked ? "WhatsApp linked" : "Link WhatsApp"}
              detail={
                whatsapp?.whatsappLinked
                  ? whatsapp.whatsappNumber || "Connected"
                  : whatsapp?.whatsappLinkCode
                    ? `Code ${whatsapp.whatsappLinkCode}`
                    : "Create invoices from chat"
              }
              href="/dashboard/whatsapp"
            />
            <ActionRow
              icon="wallet"
              title="Withdraw to bank"
              detail="Move your balance to a Nigerian bank"
              href="/dashboard/withdraw"
            />
            <ActionRow
              icon="seal"
              title="Verify a receipt"
              detail="Scan a QR or enter a receipt ID"
              href="/verify"
            />
            <ActionRow
              icon="ticket"
              title="Recent receipts"
              detail="Settled invoices appear below"
              href="#recent-invoices"
            />
          </section>
        </div>
      ) : (
        <div className="desk-shelves">
          <form
            id="pay"
            className="desk-paper wk-stack"
            onSubmit={(event) => {
              event.preventDefault();
              void openJob.run(async () => openInvoice());
            }}
          >
            <div className="desk-paper-head">
              <span>Pay an invoice</span>
              <span>Invoice ID</span>
            </div>
            <label className="wk-field">
              Invoice ID or payment link
              <input
                required
                value={invoiceKey}
                onChange={(event) => setInvoiceKey(event.target.value)}
                placeholder="INV-8492"
                autoCapitalize="characters"
                spellCheck={false}
              />
            </label>
            {openJob.error && <Notice error>{openJob.error}</Notice>}
            <button className="wk-btn primary desk-wide" type="submit" disabled={openJob.busy}>
              Open checkout
              <FieldIcon name="arrow" size={18} />
            </button>
            <p className="wk-help">
              You can also pay by bank transfer, card or USSD without signing in to Kova.
            </p>
          </form>
          <section aria-labelledby="buyer-actions-title">
            <div className="desk-shelf-head">
              <h2 id="buyer-actions-title">Quick actions</h2>
            </div>
            <ActionRow
              icon="seal"
              title="Verify a receipt"
              detail="Check the ML-DSA-65 signature"
              href="/verify"
            />
            <ActionRow
              icon="chat"
              title={whatsapp?.whatsappLinked ? "WhatsApp linked" : "Link WhatsApp"}
              detail={
                whatsapp?.whatsappLinked
                  ? whatsapp.whatsappNumber || "Connected"
                  : "Receive signed receipts in chat"
              }
              href="/dashboard/whatsapp"
            />
            <ActionRow
              icon="shop"
              title="Visit Kova"
              detail="Product overview and demo steps"
              href="/"
            />
          </section>
        </div>
      )}

      <section className="desk-book wk-lower" id="recent-invoices">
        <div className="desk-shelf-head">
          <h2>{merchant ? "Recent invoices" : "Paid invoices"}</h2>
          <button type="button" className="desk-link" onClick={() => void refresh(true)}>
            Refresh
          </button>
        </div>
        <InvoiceLedger
          invoices={invoices}
          loading={loadingInvoices}
          error={loadError}
          role={user.role}
          emptyTitle={merchant ? "No invoices yet" : "No paid invoices yet"}
          emptyBody={
            merchant
              ? "Create your first Naira payment request above. It will appear here as soon as it is issued."
              : "Open a payment link or enter an invoice ID above. Paid invoices and receipts will appear here."
          }
        />
      </section>
    </>
  );
}
