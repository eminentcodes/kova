"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, broadcastUser, messageOf } from "@/lib/client";
import type { PublicUser } from "@/lib/types";
import { CopyButton, Heading, Icon, ModeTag, Notice, Rows, useJob } from "./Ui";

type WhatsAppStatus = {
  role: "MERCHANT" | "BUYER";
  whatsappLinked: boolean;
  whatsappNumber: string | null;
  whatsappLinkCode: string | null;
  whatsappDeepLink: string | null;
  botNumber: string;
  configured: boolean;
};

type SimulateResponse = {
  reply: string;
  action: string;
  linked: boolean;
  invoiceId: string | null;
  invoicePath: string | null;
  currentUser: PublicUser | null;
};

type Bubble = { id: number; from: "user" | "bot"; text: string; invoicePath?: string | null };

export default function WhatsAppDesk({ initialUser }: { initialUser: PublicUser }) {
  const [status, setStatus] = useState<WhatsAppStatus | null>(null);
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");
  const [messages, setMessages] = useState<Bubble[]>([
    {
      id: 1,
      from: "bot",
      text: "Send Hi to see your commands, or try: Invoice 25000 Senator Native Wear",
    },
  ]);
  const nextId = useRef(2);
  const chatEnd = useRef<HTMLDivElement>(null);
  const sendJob = useJob();

  const refreshStatus = useCallback(async () => {
    setLoadError("");
    try {
      const next = await api<WhatsAppStatus>("/api/whatsapp/status");
      setStatus(next);
    } catch (reason) {
      setLoadError(messageOf(reason));
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);

  async function send(input: string) {
    const trimmed = input.trim();
    if (!trimmed) throw new Error("Type a WhatsApp command first.");
    setMessage("");
    setMessages((current) => [
      ...current,
      { id: nextId.current++, from: "user", text: trimmed },
    ]);
    const result = await api<SimulateResponse>("/api/whatsapp/simulate", { message: trimmed });
    setMessages((current) => [
      ...current,
      {
        id: nextId.current++,
        from: "bot",
        text: result.reply,
        invoicePath: result.invoicePath,
      },
    ]);
    if (result.currentUser) broadcastUser(result.currentUser);
    await refreshStatus();
  }

  const quickCommands =
    initialUser.role === "MERCHANT"
      ? ["Hi", "Invoice 25000 Senator Native Wear", "Balance"]
      : ["Hi", "Balance"];

  return (
    <>
      <header className="desk-home-head">
        <h1>WhatsApp desk</h1>
        <ModeTag>{status?.configured ? "Twilio connected" : "Sandbox simulator"}</ModeTag>
      </header>

      {loadError && <Notice error>{loadError}</Notice>}

      <div className="desk-library">
        <section className="desk-paper wk-stack" aria-labelledby="whatsapp-connection-title">
          <div className="desk-paper-head">
            <span id="whatsapp-connection-title">Connection</span>
            <ModeTag>{status?.whatsappLinked ? "Linked" : "Not linked"}</ModeTag>
          </div>
          {!status ? (
            <Notice>Reading WhatsApp status...</Notice>
          ) : status.whatsappLinked ? (
            <>
              <h2>WhatsApp is linked</h2>
              <p className="wk-muted">
                Invoices created here and signed receipts are delivered to your linked chat.
              </p>
              <Rows
                rows={[
                  ["WhatsApp number", status.whatsappNumber || initialUser.phoneNumber],
                  ["Account", initialUser.businessName || initialUser.fullName],
                  ["Receipt delivery", "Automatic after settlement"],
                ]}
              />
              <Link className="wk-btn quiet" href="/verify">
                <Icon name="seal" />
                Open receipt verifier
              </Link>
            </>
          ) : (
            <>
              <h2>Link WhatsApp</h2>
              <p className="wk-muted">
                Send your linking code from WhatsApp to create invoices and receive signed receipts in chat.
              </p>
              {status.whatsappLinkCode ? (
                <>
                  <div className="wk-code-box">
                    <small>Your linking code</small>
                    <strong>{status.whatsappLinkCode}</strong>
                  </div>
                  <div className="wk-actions">
                    {status.whatsappDeepLink && (
                      <a
                        className="wk-btn primary"
                        href={status.whatsappDeepLink}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Icon name="chat" />
                        Open WhatsApp
                      </a>
                    )}
                    <CopyButton value={status.whatsappLinkCode} label="Copy code" />
                  </div>
                  <p className="wk-help">
                    Tap Open WhatsApp or message +{status.botNumber} with {status.whatsappLinkCode}. The
                    code links automatically and disappears from this page.
                    {status.configured
                      ? " If you are using the Twilio WhatsApp Sandbox, join the sandbox from your phone first."
                      : ""}
                  </p>
                </>
              ) : (
                <Notice error>
                  No linking code is available for this account. Reload the page or create a new Kova account.
                </Notice>
              )}
            </>
          )}
        </section>

        <section className="desk-paper wk-stack" aria-labelledby="whatsapp-simulator-title">
          <div className="desk-paper-head">
            <span id="whatsapp-simulator-title">Chat simulator</span>
            <span>Sandbox</span>
          </div>
          <div className="desk-chat" role="log" aria-live="polite" aria-label="WhatsApp simulator messages">
            {messages.map((bubble) => (
              <div key={bubble.id} className={`desk-bubble ${bubble.from}`}>
                <span>{bubble.text}</span>
                {bubble.invoicePath && (
                  <Link className="wk-text-link" href={bubble.invoicePath}>
                    Open payment link
                  </Link>
                )}
              </div>
            ))}
            <div ref={chatEnd} />
          </div>
          <div className="desk-presets" aria-label="Quick commands">
            {quickCommands.map((command) => (
              <button
                key={command}
                type="button"
                disabled={sendJob.busy}
                onClick={() => void sendJob.run(() => send(command))}
              >
                {command}
              </button>
            ))}
          </div>
          <form
            className="wk-stack"
            onSubmit={(event) => {
              event.preventDefault();
              void sendJob.run(() => send(message));
            }}
          >
            <label className="wk-field">
              Message
              <input
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Invoice 25000 Senator Native Wear"
                maxLength={500}
                disabled={sendJob.busy}
              />
            </label>
            {sendJob.error && <Notice error>{sendJob.error}</Notice>}
            <button className="wk-btn primary" type="submit" disabled={sendJob.busy}>
              {sendJob.busy ? "Sending..." : "Send message"}
              <Icon name="chat" />
            </button>
          </form>
        </section>
      </div>

      <section className="desk-book wk-lower" aria-labelledby="whatsapp-commands-title">
        <div className="desk-shelf-head">
          <h2 id="whatsapp-commands-title">WhatsApp commands</h2>
        </div>
        <Rows
          rows={[
            ["Create invoice", "Invoice 25000 Senator Native Wear"],
            ["Rename business", "Business Adeola Tailoring Studio"],
            ["Check balance", "Balance"],
            ["Show help", "Hi"],
          ]}
        />
        <p className="wk-help">
          Inbound messages are signed and checked by the Twilio webhook when configured. The simulator
          runs the same service functions locally.
        </p>
        {status?.whatsappLinked && (
          <p className="wk-help">
            Linked {status.whatsappNumber || initialUser.phoneNumber} · Receipts deliver automatically
          </p>
        )}
      </section>
    </>
  );
}
