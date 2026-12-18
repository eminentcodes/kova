import Link from "next/link";
import { Brand } from "@/components/landing/Brand";
import { BillTickets } from "./BillTickets";
import { CounterGuide } from "./CounterGuide";
import { Counterpieces } from "./Counterpieces";
import { FieldIcon } from "./FieldIcon";
import { SiteNav } from "./SiteNav";
import { FeeDesk } from "./FeeDesk";
import { BeforeYouStart } from "./BeforeYouStart";
import "./front-door.css";

function Open({ text = "Open app", href = "/dashboard", light = false }: { text?: string; href?: string; light?: boolean }) {
  return (
    <Link href={href} className={`k-button${light ? " light" : ""}`}>
      {text}
      <FieldIcon name="northeast" size={17} />
    </Link>
  );
}

export default function FrontDoor() {
  return (
    <div className="k-site">
      <a href="#content" className="k-skip">
        Skip to content
      </a>
      <SiteNav brand={<Brand />} />
      <main id="content">
        <section className="k-theatre">
          <Counterpieces />
          <div className="k-hero-center">
            <p className="k-overline">
              <span className="k-pip" /> Payments &amp; proof for Nigerian commerce
            </p>
            <h1 aria-label="Naira on the bill. Proof in your hand.">
              <span className="k-line">
                <span>Naira on the bill.</span>
              </span>
              <span className="k-line kd-punch">
                <span>
                  Proof in your hand<span className="k-period">.</span>
                </span>
              </span>
            </h1>
            <p className="k-intro">
              Quote in Naira. Share a link, QR code or WhatsApp invoice. Get paid by Kova Wallet or bank
              transfer—and hand every customer a tamper-proof ML-DSA-65 receipt.
            </p>
            <div className="k-buttons">
              <Open text="Start a sale" />
            </div>
            <small className="k-network">Naira rails · Link, QR or WhatsApp · Sandbox demo</small>
          </div>
        </section>

        <section id="counter" className="k-wrap k-section" data-reveal>
          <div className="k-section-head">
            <div>
              <p className="k-index">How it works</p>
              <h2>A sale, from quote to proof.</h2>
            </div>
            <p>Follow one ₦25,000 tailoring invoice from the counter to a cryptographically verified receipt.</p>
          </div>
          <CounterGuide />
        </section>

        <section id="payment-links" className="k-band">
          <div className="k-wrap k-send" data-reveal>
            <div>
              <p className="k-index">Links, QR &amp; WhatsApp</p>
              <h2>
                Their phone.
                <br />
                Your checkout.
              </h2>
              <p>
                Taking an order in chat? Create a Naira invoice from the dashboard or WhatsApp. The buyer
                sees your verified business name, item and locked total—then pays by wallet or bank
                transfer. Both sides get a signed receipt.
              </p>
              <Open text="Create an invoice" href="/dashboard" light />
            </div>
            <div className="k-ticket-art">
              <BillTickets />
              <span>One invoice, from chat to signed receipt · illustration</span>
            </div>
          </div>
        </section>

        <section id="proof" className="k-wrap k-section k-proof" data-reveal>
          <figure className="k-imprint">
            <div className="k-proof-doc">
              <span>Kova / Settlement record</span>
              <strong>Sale receipt</strong>
              <div>
                <span>Bill total</span>
                <b>₦25,000</b>
              </div>
              <div>
                <span>Item</span>
                <b>Senator Native Wear</b>
              </div>
              <div>
                <span>Signature</span>
                <b>ML-DSA-65</b>
              </div>
              <small>Specimen · not a settled payment</small>
            </div>
            <div className="k-imprint-stamp">
              <FieldIcon name="seal" size={48} />
              <b>Receipt seal</b>
            </div>
          </figure>
          <div>
            <p className="k-index">After the sale</p>
            <h2>
              Screenshots fade.
              <br />
              Proof shouldn&apos;t.
            </h2>
            <p>
              Kova builds the receipt only after settlement is confirmed and signs it with ML-DSA-65. Staff
              scan the QR or enter the receipt ID to see VERIFIED &amp; SETTLED. Edit the amount on a saved
              copy and the signature fails. Every signed field is also checked against the settled invoice.
            </p>
            <Link className="k-text" href="/verify">
              Verify a receipt <FieldIcon name="northeast" size={17} />
            </Link>
          </div>
        </section>

        <FeeDesk />
        <BeforeYouStart />

        <section className="k-close">
          <div className="k-wrap" data-reveal>
            <div>
              <p className="k-index">Your turn at the till</p>
              <h2>Ring up a Naira bill.</h2>
            </div>
            <Open text="Open Kova" href="/dashboard" />
          </div>
        </section>
      </main>
      <footer className="k-wrap k-foot">
        <Brand />
        <span>Naira payments · ML-DSA-65 receipts</span>
        <a href="https://heydamir.design/unslop" rel="noreferrer" target="_blank">
          Unslop by Damir Sokolovsky
        </a>
      </footer>
    </div>
  );
}
