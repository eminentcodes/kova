import Link from "next/link";
import { FieldIcon, type FieldIconName } from "./FieldIcon";

const paths: { role: string; action: string; href: string; icon: FieldIconName }[] = [
  { role: "For merchants", action: "Create a Naira invoice", href: "/dashboard", icon: "till" },
  { role: "For chat sellers", action: "Create bills in WhatsApp", href: "/dashboard/whatsapp", icon: "chat" },
  { role: "For staff & buyers", action: "Verify a receipt's seal", href: "/verify", icon: "seal" },
];

const answers = [
  [
    "Do I need to install an app or browser extension?",
    "No. Kova runs in the browser and in WhatsApp. Merchants and buyers sign in with a Nigerian phone number and PIN—nothing else is needed.",
  ],
  [
    "How does Kova handle a proxy payer?",
    "The merchant shares one payment link or QR code. Whoever is paying opens it and pays by Kova Wallet or by bank transfer, card or USSD. The receipt records the payer name and settled amount.",
  ],
  [
    "What makes a receipt tamper-proof?",
    "After Kova confirms settlement, it signs the canonical receipt with ML-DSA-65 post-quantum cryptography. Change the amount or any signed field and the signature check fails.",
  ],
  [
    "Does checkout use real money?",
    "The demo runs in sandbox mode by default: buyer wallets hold demo Naira and bank confirmations are simulated. Add Paystack and Twilio keys to switch on live bank transfer and WhatsApp delivery.",
  ],
];

export function BeforeYouStart() {
  return (
    <section className="k-wrap k-section kd-start" id="questions" data-reveal>
      <div>
        <p className="k-index">Getting started</p>
        <h2>
          Pick your side
          <br />
          of the counter.
        </h2>
        <div className="kd-paths">
          {paths.map((path) => (
            <Link key={path.href} href={path.href}>
              <FieldIcon name={path.icon} size={25} />
              <span>
                <small>{path.role}</small>
                {path.action}
              </span>
              <FieldIcon name="northeast" size={17} />
            </Link>
          ))}
        </div>
      </div>
      <div className="kd-answers">
        <h3>Before you sign</h3>
        {answers.map(([question, answer]) => (
          <details key={question}>
            <summary>
              {question}
              <span aria-hidden="true" />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
