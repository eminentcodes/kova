"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FieldIcon } from "@/components/site/FieldIcon";
import { api } from "@/lib/client";
import { DEMO_ACCOUNTS } from "@/lib/demo";
import { formatKobo } from "@/lib/money";
import { Heading, Icon, ModeTag, Notice, Rows, useJob } from "./Ui";

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const login = mode === "login";
  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [pin, setPin] = useState("");
  const [role, setRole] = useState<"MERCHANT" | "BUYER">("MERCHANT");
  const formJob = useJob();
  const demoJob = useJob();

  async function submit() {
    if (login) {
      await api("/api/auth/login", { phoneNumber, pin });
    } else {
      await api("/api/auth/signup", {
        fullName,
        businessName: role === "MERCHANT" ? businessName : null,
        phoneNumber,
        pin,
        role,
      });
    }
    router.push("/dashboard");
    router.refresh();
  }

  async function demoSignIn(demoRole: "MERCHANT" | "BUYER") {
    await api("/api/auth/demo", { role: demoRole });
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <>
      <Heading
        title={login ? "Sign in to Kova" : "Create a Kova account"}
        intro={
          login
            ? "Use your Nigerian phone number and 4 to 6 digit PIN to open your desk."
            : "One phone number is all it takes to issue Naira invoices and receive signed receipts."
        }
        tag="Phone + PIN"
      />

      <div className="desk-library">
        <section className="desk-idcard">
          <div>
            <Icon name={login ? "wallet" : "shop"} size={26} />
            <ModeTag>ML-DSA-65</ModeTag>
          </div>
          <h2>{login ? "Your counter, ready." : "Sell in Naira. Prove every alert."}</h2>
          <p>
            {login
              ? "Open your balance, create a payment link or verify a customer receipt in one place."
              : "Start with a Naira quote. Share a link, QR code or WhatsApp message. Get paid by wallet or bank transfer."}
          </p>
          <p>
            {login
              ? "Sign in with your phone number and PIN. No bank app login required."
              : "Buyers start with a ₦100,000 demo balance. Merchants get a LINK-XXXX WhatsApp code."}
          </p>
        </section>

        <section className="desk-paper wk-stack">
          <form
            className="wk-stack"
            onSubmit={(event) => {
              event.preventDefault();
              void formJob.run(submit);
            }}
          >
            {!login && (
              <>
                <fieldset className="wk-stack" style={{ border: 0, padding: 0, margin: 0 }}>
                  <legend className="wk-field" style={{ padding: 0 }}>Account type</legend>
                  <div className="desk-presets" role="group" aria-label="Account type">
                    {(["MERCHANT", "BUYER"] as const).map((option) => (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={role === option}
                        onClick={() => setRole(option)}
                      >
                        {option === "MERCHANT" ? "Merchant" : "Buyer"}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label className="wk-field">
                  Full name
                  <input
                    required
                    autoComplete="name"
                    maxLength={80}
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="Adeola Adebayo"
                  />
                </label>
                {role === "MERCHANT" && (
                  <label className="wk-field">
                    Business name
                    <input
                      required
                      maxLength={80}
                      value={businessName}
                      onChange={(event) => setBusinessName(event.target.value)}
                      placeholder="Adeola Tailoring Studio"
                    />
                  </label>
                )}
              </>
            )}
            <label className="wk-field">
              Nigerian phone number
              <input
                required
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phoneNumber}
                onChange={(event) => setPhoneNumber(event.target.value)}
                placeholder="0803 000 0001"
              />
            </label>
            <label className="wk-field">
              PIN
              <input
                required
                type="password"
                inputMode="numeric"
                autoComplete={login ? "current-password" : "new-password"}
                pattern="[0-9]{4,6}"
                minLength={4}
                maxLength={6}
                value={pin}
                onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))}
                placeholder="4 to 6 digits"
              />
            </label>
            {formJob.error && <Notice error>{formJob.error}</Notice>}
            <button className="wk-btn primary desk-wide" type="submit" disabled={formJob.busy}>
              {formJob.busy ? "Working..." : login ? "Sign in" : "Create account"}
              <FieldIcon name={login ? "arrow" : "shop"} size={18} />
            </button>
          </form>

          {login ? (
            <div className="desk-entry-settings wk-stack">
              <div className="desk-paper-head">
                <span>Judge demo accounts</span>
                <span>Sandbox</span>
              </div>
              <p className="wk-help">
                These accounts are created on first use. You can also sign up with any Nigerian mobile number.
              </p>
              {DEMO_ACCOUNTS.map((account) => (
                <div key={account.role} className="wk-actions">
                  <button
                    type="button"
                    className="wk-btn quiet"
                    disabled={demoJob.busy}
                    onClick={() => void demoJob.run(async () => demoSignIn(account.role))}
                  >
                    <Icon name={account.role === "MERCHANT" ? "shop" : "wallet"} />
                    {account.label}
                  </button>
                  <span className="wk-help">
                    {account.displayPhone} · PIN {account.pin} · {formatKobo(account.openingBalanceKobo)}
                  </span>
                </div>
              ))}
              {demoJob.error && <Notice error>{demoJob.error}</Notice>}
              <Link className="wk-text-link" href="/signup">
                Need a new account? Sign up
              </Link>
            </div>
          ) : (
            <div className="desk-entry-settings wk-stack">
              <Rows
                rows={[
                  ["Buyer opening balance", "₦100,000.00 demo"],
                  ["Merchant onboarding", "Instant LINK-XXXX WhatsApp code"],
                  ["Receipts", "Signed with ML-DSA-65"],
                ]}
              />
              <Link className="wk-text-link" href="/login">
                Already have an account? Sign in
              </Link>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
