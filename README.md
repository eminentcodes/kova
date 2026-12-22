> **Judging Kova?** Open [JUDGE.md](JUDGE.md) first. It lists the shortest demo path, demo accounts, and the route or test behind each claim.

<div align="center">

<img src="public/kova-mark.svg" alt="Kova" width="96" height="96">

# Kova

### Instant Naira invoices with tamper-proof receipts.

Kova gives Nigerian merchants one link, QR code or WhatsApp invoice to collect Naira and one signed receipt to prove settlement. Customers pay from a funded Kova Wallet or a guest bank/card rail, and every settled payment is issued an ML-DSA-65 digital receipt that any staff member can verify in one scan.

[![Zura Hack](https://img.shields.io/badge/Zura%20Hack-Beta%20Edition-0b4032?style=for-the-badge)](https://www.zura.com.ng/hackathon/beta-edition)
![Track](https://img.shields.io/badge/Track-Fintech%20%26%20payments-e1f478?style=for-the-badge)
![Signatures](https://img.shields.io/badge/Receipts-ML--DSA--65-0b4032?style=for-the-badge)
![Next.js](https://img.shields.io/badge/Next.js-15.5-000000?style=for-the-badge&logo=nextdotjs)
[![License](https://img.shields.io/badge/License-MIT-0b4032?style=for-the-badge)](LICENSE)

### Start here

| Open | What you'll find |
| --- | --- |
| **[Run Kova locally](#run-locally)** | Start the app with demo accounts, a seeded signed receipt and working Naira rails. |
| **[Judge's guide](JUDGE.md)** | What to open, what to try, and the evidence for each requirement. |
| **[Demo walkthrough](docs/walkthrough.md)** | Step-by-step script with exact routes and talking points. |
| **[Proofs](PROOFS.md)** | Reproducible checks for settlement, signatures, withdrawals, WhatsApp and gateway adapters. |
| **[Receipts: check them yourself](#receipts-check-them-yourself)** | How a settled invoice is signed, verified and rejected when edited. |
| **[Architecture](docs/architecture.md)** | System layers, data model, flows, cryptography and security boundaries. |

<img src="docs/readme/landing-desktop.png" alt="Kova landing page showing the counter story, payment links and receipt verification" width="860">

</div>

---

## Table of contents

| Product | Proof and code |
| --- | --- |
| [The problem](#the-problem) | [Security model](#security-model) |
| [What it does](#what-it-does) | [Receipts: check them yourself](#receipts-check-them-yourself) |
| [How it meets the category](#how-it-meets-the-category) | [Verify it yourself](#verify-it-yourself) |
| [How it works](#how-it-works) · [Architecture](#architecture) | [Demo accounts and endpoints](#demo-accounts-and-endpoints) |
| [States of an invoice](#states-of-an-invoice) | [Tech stack: what is used where](#tech-stack-what-is-used-where) |
| [Payment rails](#payment-rails) | [API reference](#api-reference) · [Repository](#repository) |
| [Try it](#try-it) | [Run locally](#run-locally) · [What's next](#whats-next) |
| [Credits](#credits) | [Team](#team) · [License](#license) |

---

## The problem

### 1. What is Kova?

Kova is a payment and cryptographic receipt verification platform built for Nigerian retail merchants, tailors, artisans, and social commerce vendors.

In everyday Nigerian commerce, business happens in chat, but money moves through fragmented, manual, and easily spoofed bank transfers. Kova bridges this gap by turning any Naira price quote into an instant, single-use payment link or QR code—allowing customers (or someone paying on their behalf) to pay via standard Nigerian bank transfers, cards, or USSD—while automatically issuing a mathematically tamper-proof digital receipt (signed with NIST-standardized ML-DSA-65 post-quantum cryptography) to both parties upon settlement.

**In one sentence:** Kova lets Nigerian businesses quote in Naira, get paid seamlessly by anyone, and verify every alert with cryptographic certainty—eliminating fake transfer screenshots.

### 2. The Problem Statement (Backed by Verified Data)

Nigeria processes the highest volume of real-time instant payments in Africa. Yet at the point of sale—whether in a physical shop or during a remote transaction—payment confirmation remains manual, slow, and exposed to fraud. This creates three major bottlenecks for Nigerian Micro, Small, and Medium Enterprises (MSMEs):

#### A. The Epidemic of Fake Transfer Alerts & Social Engineering Fraud

- **The Data:** According to the Nigeria Inter-Bank Settlement System (NIBSS) and Central Bank of Nigeria (CBN) industry fraud reports, Nigerian banks and payment channels lost ₦52.26 billion to fraud in 2024 and ₦25.85 billion in 2025, with mobile and web channels driving the highest attack volumes and social engineering accounting for ~48% of all fraud attempts.
- **The Ground Reality:** Across Nigerian retail hubs—from bustling open markets in Ibadan and Kano to fashion studios and electronics shops in Lagos—merchants rely on visual inspection of a buyer's phone screen or SMS alerts to confirm payment. Fraudsters routinely exploit network delays using fake bank alert apps and edited PDF/image receipts to walk away with physical inventory before a merchant realizes no money ever arrived.

#### B. Inter-Bank Delays & Manual Account Entry Errors

- **The Data:** The 2026 State of Inclusive Instant Payment Systems (SIIPS) Report (published by AfricaNenda, UNECA, and the World Bank) revealed that over 50% of surveyed users and MSMEs experienced digital payment failures—specifically delayed transaction confirmations and transfers sent to wrong recipient accounts. Crucially, 43% of users who lost money through these failures reduced their usage of digital payments.
- **The Ground Reality:** When a customer is standing at a counter waiting for an inter-bank NIP transfer alert to drop, commerce grinds to a halt. Merchants either hold paying customers hostage for 15–30 minutes waiting for a bank notification or take the risk of letting them leave unverified. Meanwhile, manually reading out or typing 10-digit NUBAN account numbers frequently results in transposed digits and lost funds.

#### C. The "Third-Party Payer" & WhatsApp Commerce Disconnect

- **The Data:** Informal and social commerce in Nigeria runs overwhelmingly on WhatsApp, yet WhatsApp lacks native Naira checkout infrastructure. Furthermore, a massive share of daily Nigerian retail transactions involve a proxy buyer—where the person negotiating or collecting the item is not the person paying.
- **The Ground Reality:** Consider a very common Nigerian scenario: an aunt visits a tailor's shop to pick up clothes while a parent pays from their office, or an assistant picks up supplies for a boss. Today, this triggers a chaotic relay race: copying an account number, pasting it into WhatsApp, waiting for the payer to make a transfer, forwarding a screenshot back to the buyer, who then shows it to a sales attendant—who still has to call the shop owner to ask, "Oga, did ₦25,000 enter?"

### 3. The Specific Problems Kova Solves

Kova eliminates raw account number sharing and visual receipt guesswork through a universal payment and verification layer:

| Pain Point in Nigerian Commerce | How It Happens Today | How Kova Solves It |
| --- | --- | --- |
| Fake & Edited Transfer Alerts | Fraudsters present altered screenshots or fake alert apps during bank delays. | Kova mints an ML-DSA-65 cryptographically signed receipt only after a server-verified bank webhook confirms Naira settlement. Any altered receipt fails verification immediately. |
| Staff & Attendant Verification Blindness | Frontline staff cannot see the business owner's bank app, causing delays or unauthorized releases. | Any staff member can scan the receipt QR code or check Kova's verification screen to confirm VERIFIED & SETTLED without accessing the owner's bank account. |
| Third-Party / Proxy Payers | Buyers manually copy-paste 10-digit account numbers and relay screenshots back and forth. | The merchant generates a single payment link or QR code. The person on-site scans it or shares the link with the payer, who pays directly with zero account-number typing. |
| Wrong-Amount & Wrong-Account Errors | Payers mistype NUBAN digits or transfer less than the agreed price. | Every Kova payment request locks in the exact Naira amount and the merchant's verified settlement destination. |

---
## What it does

| Feature | What the user can do |
| --- | --- |
| **Create a payment request** | Enter an item and Naira amount on the merchant dashboard, or send `Invoice 25000 Senator Native Wear` on WhatsApp. Kova returns an invoice, payment link and QR code. |
| **Share one checkout** | Send the link or QR to a customer at the counter or to a proxy payer in another location. Neither person types a NUBAN by hand. |
| **Pay from Kova Wallet** | A signed-in buyer pays from a pre-funded Naira balance. The debit, merchant credit, invoice status and receipt insert share one SQLite transaction. |
| **Pay as a guest** | Open the bank transfer / card tab without a Kova account. With Paystack keys, Kova redirects to hosted checkout for bank transfer, card or USSD. Without keys, the tab shows a labelled sandbox account and confirmation control. |
| **Open a signed receipt** | View a shareable receipt with merchant, item, amount, payment rail, verification QR, canonical payload, truncated signature and JSON download. |
| **Verify a receipt** | Scan the receipt QR or enter a receipt ID on `/verify`. The public verifier shows a green verified state, a red tampered state, or a not-found result. |
| **Withdraw to a bank** | Select a Nigerian bank, resolve a 10-digit NUBAN, request a payout and track `PROCESSING`, `SUCCESS` or `FAILED` history. |
| **Operate in WhatsApp** | Link an account with a `LINK-XXXX` code, create invoices, rename a business, check a balance and receive signed receipt notifications. |

---

## How it meets the category

| Zura Hack check | In Kova | Check it |
| --- | --- | --- |
| **Fintech & payments track** | Covers the merchant payment loop end to end: quote, share, collect Naira, prove settlement and withdraw. | [`lib/services/settlement.ts`](lib/services/settlement.ts), [`docs/submission.md`](docs/submission.md) |
| **Impact** | Separates the person collecting an item from the person paying, removes manual account entry and gives staff a verification screen without the owner's bank login. | [The problem](#the-problem), [`components/workspace/Verify.tsx`](components/workspace/Verify.tsx) |
| **Execution** | Typed Next.js application, atomic ledger, real ML-DSA-65 signing and verification, signed webhooks, gateway adapters and 11 automated checks. | [`scripts/test-kova.mjs`](scripts/test-kova.mjs), [`PROOFS.md`](PROOFS.md) |
| **Design** | Preserves Kova's paper, forest-green and lime visual language across the landing page, merchant desk, checkout, receipt and verifier. | [`docs/readme/`](docs/readme), [`docs/walkthrough.md`](docs/walkthrough.md) |
| **Pitch** | The counter story, demo accounts, exact routes and recommended talking points are documented for a short walkthrough. | [`docs/submission.md`](docs/submission.md), [`docs/walkthrough.md`](docs/walkthrough.md) |

---

## How it works

1. The merchant creates an invoice for an item and exact Naira amount. Kova validates the amount in integer kobo and stores the invoice as `PENDING`.
2. Kova returns a payment link (`/pay/INV-XXXX`) and QR code. A linked merchant can trigger the same `createInvoice()` service from WhatsApp.
3. The buyer or proxy payer opens checkout and sees the business name, item description and locked total.
4. The payer chooses **Kova Wallet** or **Bank transfer / Card**. Wallet settlement runs atomically. The guest rail either starts a labelled sandbox confirmation or redirects to Paystack hosted checkout.
5. On settlement, Kova debits the buyer or records the gateway reference, credits the merchant, marks the invoice `SETTLED`, builds the canonical receipt payload and signs it with ML-DSA-65 in the same transaction.
6. Staff open `/verify`, scan the receipt QR or enter the receipt ID. Kova checks the signature and cross-checks the signed fields against the settled invoice.

### Architecture

```mermaid
flowchart TB
    Merchant([Merchant]) --> UI
    Buyer([Buyer or proxy payer]) --> UI
    Staff([Counter staff]) --> UI
    WhatsAppUser([WhatsApp user]) --> Twilio

    subgraph Browser["Browser"]
        UI["Next.js pages: landing, dashboard, checkout, receipt, verify"]
    end

    subgraph Server["Next.js server"]
        API["API routes and session auth"]
        WhatsAppAPI["WhatsApp webhook and simulator"]
        Services["Shared services: invoices, settlement, receipts, payouts, WhatsApp"]
        Ledger[("SQLite ledger: users, invoices, receipts, payouts, meta")]
        Crypto["ML-DSA-65 signing and verification"]
        Keys["Public key: /api/pqc and /.well-known/kova-pqc.json"]
        API <--> Services
        WhatsAppAPI <--> Services
        Services <--> Ledger
        Services <--> Crypto
        Crypto --> Keys
    end

    subgraph Gateways["Optional live gateways"]
        Paystack["Paystack: hosted NGN checkout, banks, NUBAN resolution, transfers"]
        Twilio["Twilio: WhatsApp inbound webhook and outbound replies"]
    end

    UI -->|JSON and form requests| API
    Twilio -->|POST /api/webhooks/whatsapp| WhatsAppAPI
    Services -->|Initialize, verify and transfer| Paystack
    Paystack -->|Signed webhook POST /api/webhooks/paystack| API
    Services -->|Outbound WhatsApp messages| Twilio
```

Kova runs as one Node.js application. Next.js pages and API routes call a shared service layer, so the web dashboard, WhatsApp handler, tests and payment callbacks use the same invoice and settlement logic. The server owns the ledger, the ML-DSA-65 secret key and gateway secrets. The browser never sees the signing secret or Paystack secret key.

### One invoice, step by step

[`lib/services/settlement.ts`](lib/services/settlement.ts) owns the settlement path. [`lib/pqc.ts`](lib/pqc.ts) owns key loading, canonical signing and verification. [`lib/services/receipts.ts`](lib/services/receipts.ts) cross-checks the signed receipt against the settled invoice.

```mermaid
sequenceDiagram
    autonumber
    actor Merchant
    actor Payer as Buyer or proxy payer
    actor Staff as Counter staff
    participant App as Kova
    participant Ledger as SQLite
    participant Paystack as Paystack (optional)

    Merchant->>App: Create invoice: Senator Native Wear, ₦25,000
    App->>Ledger: INSERT invoice (PENDING)
    App-->>Merchant: Payment link + QR code
    Merchant-->>Payer: Share link, QR or WhatsApp message
    Payer->>App: Open /pay/INV-XXXX
    alt Kova Wallet
        Payer->>App: Pay from funded wallet
        App->>Ledger: BEGIN IMMEDIATE; debit buyer, credit merchant, mark SETTLED, insert receipt
    else Guest bank transfer / card
        App->>Paystack: Initialize hosted checkout
        Paystack-->>Payer: Bank transfer, card or USSD checkout
        Paystack->>App: Signed charge.success webhook or return callback verification
        App->>Ledger: Verify reference, NGN currency and exact amount; settle idempotently
    end
    App->>App: Canonical JSON -> ML-DSA-65 sign (context kova-receipt-v1)
    App-->>Payer: Receipt link + verification QR
    Staff->>App: Scan QR or enter receipt ID on /verify
    App-->>Staff: VERIFIED & SETTLED or TAMPERED RECEIPT
```

| Action | Stored record |
| --- | --- |
| Issue invoice | `invoices.id = INV-XXXX`, `status = PENDING`, `amount_kobo` |
| Settle payment | `invoices.status = SETTLED`, `payment_rail`, `gateway_ref`, `payer_*`, `settled_at` |
| Issue receipt | `receipts.id = RCP-XXXX`, canonical payload, Base64 ML-DSA-65 signature, key ID |
| Verify receipt | Signature check plus field-by-field comparison against the settled invoice |

The wallet path and guest rail both converge on `settleInvoice()`. A repeated settlement call for a `SETTLED` invoice returns the existing receipt ID with `alreadySettled: true` instead of charging or crediting twice.

---

## States of an invoice

Pending, settled. These are application states stored in the `invoices` table. A pending invoice can be paid once by Kova Wallet or the guest rail. Once settled, it has exactly one receipt row and cannot be settled again. A merchant withdrawal has its own separate payout states: `PROCESSING`, `SUCCESS` and `FAILED`.

---

## Payment rails

| Rail | How it works | What the user sees |
| --- | --- | --- |
| **Kova Wallet** | A signed-in buyer pays from their pre-funded Naira balance. The debit, merchant credit, invoice update and receipt insert run inside one SQLite `BEGIN IMMEDIATE` transaction. | Instant settlement, no external gateway call, immediate signed receipt. Demo buyer accounts start with ₦100,000 and can top up ₦50,000 at a time. |
| **Guest bank transfer / card** | A payer without a Kova account opens the same invoice. With Paystack keys, Kova initializes hosted checkout for bank transfer, card or USSD. Settlement arrives through the signed `charge.success` webhook or the browser return callback (`POST /api/payments/verify`). | Paystack's hosted NGN checkout when configured; otherwise a clearly labelled sandbox account and **Simulate bank confirmation** button. |

Paystack is optional. Without credentials, the guest rail, NUBAN resolution and payouts run in documented sandbox mode. With credentials, Kova uses Paystack bank listing, NUBAN resolution, hosted checkout, callback verification, transfer recipients and pending-payout reconciliation. The `/api/health` route reports whether Paystack is configured and whether the key is `test` or `live`.

---

## Technology

| Technology | Where Kova uses it |
| --- | --- |
| **ML-DSA-65 (NIST FIPS 204)** | Receipt signing and verification through `@noble/post-quantum`. Kova signs the UTF-8 bytes of sorted-key JSON with context `kova-receipt-v1`. Public metadata is exposed at [`/api/pqc`](app/api/pqc/route.ts) and [`/.well-known/kova-pqc.json`](app/.well-known/kova-pqc.json/route.ts). |
| **Next.js 15.5 and React 19** | Landing page, authentication, merchant desk, buyer checkout, receipt view, public verifier, withdrawal desk and WhatsApp simulator. |
| **Node.js 22 SQLite** | Built-in `node:sqlite` in WAL mode with foreign keys, integer kobo arithmetic, conditional balance updates and `BEGIN IMMEDIATE` transactions. |
| **Paystack** | Hosted NGN checkout, signed `charge.success` webhooks, bank listing, NUBAN resolution, transfers and `/transfer/verify/:reference` reconciliation. |
| **Twilio** | Signed WhatsApp inbound webhooks, account linking, invoice commands, balance lookup and outbound receipt notifications. |
| **QR code generation** | Payment links and receipt verification links are rendered as scannable QR data URLs with `qrcode`. |

To generate an explicit receipt keypair instead of the zero-config SQLite-stored keypair, run `npm run keys` and place the three printed `PQC_*` values in `.env.local` or the deployment secret store.

---

## Security model

### What stops each mismatch

| Case | What Kova can establish | What it can't establish |
| --- | --- | --- |
| A receipt amount or field is edited | The edited canonical payload produces a different byte sequence, so the stored ML-DSA-65 signature fails verification. | A perfectly valid receipt from a different merchant still needs a human check that the business name is the one you meant to pay. |
| A screenshot is fabricated | A screenshot has no valid Kova signature or matching settled invoice record. Staff verifying through `/verify` do not rely on the image. | Kova cannot stop someone from photographing a valid receipt and reusing it for a different transaction. Each receipt is tied to its invoice ID, merchant and amount. |
| A Paystack webhook body is altered | Kova checks the `x-paystack-signature` HMAC-SHA512 against the raw request body before processing. | Kova trusts Paystack's signed event and account configuration. It does not independently operate bank settlement finality. |
| A Paystack callback references the wrong bill, currency or amount | `POST /api/payments/verify` and the webhook reject a mismatched reference, non-NGN currency or amount that differs from the invoice. | Kova cannot recover funds sent outside the invoice flow or reverse a bank transfer on its own. |
| A payment or webhook is replayed | Settlement is idempotent. A `SETTLED` invoice returns its existing receipt; payout transitions are guarded by payout ID and transfer reference. | Duplicate WhatsApp notifications or gateway retries may still arrive; they do not create a second receipt or a second debit. |
| A withdrawal transfer fails | Immediate failure or a later failed/reversed webhook marks the payout `FAILED` and restores the merchant balance in a transaction. | A transfer reported as `pending` stays `PROCESSING` until a webhook or verified status check confirms the result. |
| The database receipt row is changed | Verification recomputes sorted-key JSON, checks canonical form, verifies the signature and compares every signed field with the settled invoice row. | Anyone holding the server's ML-DSA-65 secret key or filesystem can sign or alter the local database. Protect deployment secrets and the SQLite file. |
| Twilio sends a forged webhook | Kova validates `X-Twilio-Signature` against the public URL and sorted form fields when Twilio is configured. | Kova trusts Twilio's request signature and your configured public URL; it does not verify the human behind a WhatsApp account. |

---

## Receipts: check them yourself

### One paid invoice, from start to finish

The repository seeds one settled invoice, `Senator Native Wear` for **₦25,000**, and one pending invoice, `Ankara Two-Piece` for **₦18,000**. The settled invoice is paid by the demo buyer from Kova Wallet and receives a real ML-DSA-65 receipt.

Run the seed and start the app:

```powershell
npm ci
npm run seed
npm run dev
```

The seed prints the receipt ID and the exact `/receipt/RCP-XXXX` and `/verify/RCP-XXXX` paths. Open either route to inspect the signed receipt and verification result.

The canonical payload uses sorted keys, for example:

```json
{"amountKobo":2500000,"invoiceId":"INV-8492","merchant":"Adeola Tailoring Studio","receiptId":"RCP-9921","status":"SETTLED","timestamp":"2026-12-18T10:15:00.000Z"}
```

The receipt page exposes the stored payload and full Base64 signature in **Inspect seal**. The signing public key is available at:

- `GET /api/pqc`
- `GET /.well-known/kova-pqc.json`

The response declares `ML-DSA-65`, `NIST FIPS 204`, the key ID, Base64 public key, `kova-receipt-v1` context and sorted-key JSON canonicalization.

<img src="docs/readme/receipt-desktop.png" alt="Kova signed receipt with verification QR and seal inspector" width="860">

### Checkout adapter tests

The committed repository has no recorded live payment and ships no Paystack or Twilio credentials. Test 10 in [`scripts/test-kova.mjs`](scripts/test-kova.mjs) runs the full Paystack and Twilio adapter contracts against a local HTTP mock: bank listing, NUBAN resolution, transaction initialization and verification, signed webhook validation, receipt delivery with a guest payer phone, payout reconciliation and refund on failure, plus Twilio signature checking and outbound error handling. `npm test` runs that suite without contacting either provider.

When an operator supplies keys and configures webhooks, the same routes switch from labelled sandbox mode to Paystack hosted checkout and Twilio WhatsApp delivery. `/api/health` reports the active state.

### Checks that should fail

| Check | Expected result | Evidence |
| --- | --- | --- |
| Edit the signed amount in the tamper test on `/verify` | Signature fails and the page shows **TAMPERED RECEIPT**. | [Tamper test in PROOFS.md](PROOFS.md#tamper-test-proof), [`lib/services/receipts.ts`](lib/services/receipts.ts) |
| Mutate the stored canonical payload or a signed field | Verification rejects the receipt. | Test 5 in [`scripts/test-kova.mjs`](scripts/test-kova.mjs) |
| Pay a settled invoice twice | No second debit or receipt; the existing receipt is returned with `alreadySettled: true`. | Test 4 in [`scripts/test-kova.mjs`](scripts/test-kova.mjs) |
| Alter a Paystack or Twilio webhook body | Signature validation rejects the request. | Test 9 in [`scripts/test-kova.mjs`](scripts/test-kova.mjs) |
| Supply a wrong Paystack callback reference, currency or amount | Verification rejects the mismatch and leaves the invoice pending. | [`app/api/payments/verify/route.ts`](app/api/payments/verify/route.ts), Test 10 |
| Withdraw more than the merchant balance or fail a transfer | Request is rejected or the payout becomes `FAILED` and the balance is restored. | Test 7 and Test 10 in [`scripts/test-kova.mjs`](scripts/test-kova.mjs) |

---

## Verify it yourself

**1. Run the automated checks.**

```powershell
npm ci
npm test
npm run build
```

`npm test` runs eleven Node checks plus `tsc --noEmit`. The checks cover kobo parsing, signup and PIN hashing, invoice creation, atomic wallet settlement, ML-DSA-65 verification and tamper detection, sandbox bank settlement, withdrawals, WhatsApp linking and commands, webhook signatures, live gateway adapter contracts against a local HTTP server, and a source guard for the Web2-only repository.

**2. Run the counter flow.**

```powershell
npm run seed
npm run dev
```

Open <http://localhost:3000/login>, choose **Demo merchant**, create a ₦25,000 invoice, then open the payment link as **Demo buyer** and pay with Kova Wallet. Open `/verify`, scan or enter the receipt ID, and click **Test tamper detection**.

**3. Inspect the proof matrix.** See [PROOFS.md](PROOFS.md) for the receipt payload, signature sequence, tamper test, atomic ledger, withdrawal and WhatsApp checks, and the sandbox disclosure.

---

## Demo accounts and endpoints

| Item | Value |
| --- | --- |
| App (local) | `http://localhost:3000` |
| Merchant demo | Adeola Adebayo · Adeola Tailoring Studio · `0803 000 0001` · PIN `1234` · ₦45,000.00 |
| Buyer demo | Chidi Okafor · `0803 000 0002` · PIN `1234` · ₦100,000.00 |
| Public key metadata | `GET /api/pqc` and `GET /.well-known/kova-pqc.json` |
| Health and adapter status | `GET /api/health` |
| Paystack webhook | `POST /api/webhooks/paystack` |
| Twilio WhatsApp webhook | `POST /api/webhooks/whatsapp` |
| WhatsApp sandbox number | `14155238886` until `WHATSAPP_BOT_NUMBER` or `TWILIO_WHATSAPP_FROM` is changed |

The login page creates both judge accounts on first use. New buyer signups also start with ₦100,000 in demo credit. Merchant accounts receive a `LINK-XXXX` code and a pre-filled `wa.me` deep link for WhatsApp.

---

## Try it

1. Open the app and choose **Demo merchant**. Create an invoice for `Senator Native Wear` and `25000`. Kova returns a payment link and QR code.
2. Open the payment link in a second browser or private window. Choose **Demo buyer** on `/login`, or sign in with the buyer demo details.
3. On `/pay/INV-XXXX`, choose **Kova Wallet** and pay. The buyer balance falls by ₦25,000, the merchant balance rises by ₦25,000 and a signed receipt opens.
4. Open `/verify`, enter the receipt ID or scan its QR. Confirm **VERIFIED & SETTLED**, then click **Test tamper detection** to see **TAMPERED RECEIPT** without modifying the stored receipt.
5. Visit `/dashboard/withdraw` as the merchant to resolve a NUBAN and request a payout. Visit `/dashboard/whatsapp` to link via deep link or test commands in the local simulator.

The [judge's guide](JUDGE.md) has a shorter walkthrough, and [docs/walkthrough.md](docs/walkthrough.md) has the full demo script.

---

## Tech stack: what is used where

| Layer | Technology | Code |
| --- | --- | --- |
| Web and API | Next.js 15.5, React 19, TypeScript | [app](app), [components](components) |
| Ledger and persistence | Node 22 `node:sqlite`, WAL mode, integer kobo | [`lib/db.ts`](lib/db.ts), [`lib/services/settlement.ts`](lib/services/settlement.ts) |
| Receipt cryptography | `@noble/post-quantum` ML-DSA-65, `@noble/hashes` | [`lib/pqc.ts`](lib/pqc.ts), [`lib/services/receipts.ts`](lib/services/receipts.ts) |
| QR codes | `qrcode` | [`lib/qr.ts`](lib/qr.ts) |
| Payments | Paystack adapter, bank resolver, payout reconciliation | [`lib/paystack.ts`](lib/paystack.ts), [`lib/banks.ts`](lib/banks.ts), [`lib/services/payouts.ts`](lib/services/payouts.ts) |
| Messaging | Twilio adapter and WhatsApp command service | [`lib/twilio.ts`](lib/twilio.ts), [`lib/services/whatsapp.ts`](lib/services/whatsapp.ts) |
| Test suite | Node test runner, TypeScript compiler and local HTTP mock | [`scripts/test-kova.mjs`](scripts/test-kova.mjs), [`scripts/seed-demo.mjs`](scripts/seed-demo.mjs) |

---

## API reference

All API routes use the Node.js runtime. Authenticated routes read the `kova_session` HttpOnly cookie. Error responses use `{ "error": "Human-readable message", "code": "machine_readable_code" }`. See [docs/api.md](docs/api.md) for payloads, status codes and webhook verification details.

| Route | Input and result |
| --- | --- |
| `GET /api/health` | Returns service status, database mode, ML-DSA-65 key metadata, Paystack configured/test/live state and WhatsApp configured state. |
| `GET /api/pqc`, `GET /.well-known/kova-pqc.json` | Public ML-DSA-65 key metadata, key ID, context and canonicalization method. |
| `POST /api/auth/signup` | Creates a merchant or buyer with normalized Nigerian phone, hashed PIN, demo credit for buyers and a WhatsApp link code for merchants. |
| `POST /api/auth/login`, `POST /api/auth/demo`, `POST /api/auth/logout`, `GET /api/auth/me` | Session login, judge demo sign-in, logout and current-user lookup. |
| `GET /api/invoices`, `POST /api/invoices` | Lists the user's invoices; creates a pending invoice and returns its payment URL and QR data URL. |
| `GET /api/invoices/:id`, `POST /api/invoices/:id/pay` | Public checkout lookup; authenticated atomic Kova Wallet payment with idempotent receipt return. |
| `POST /api/payments/initialize` | Starts the guest rail: Paystack hosted checkout when configured, or a labelled sandbox virtual account. |
| `POST /api/payments/verify` | Verifies a Paystack return callback reference, NGN currency and exact kobo amount before settling. |
| `POST /api/payments/sandbox-confirm` | Completes the labelled sandbox guest rail when Paystack is absent or `KOVA_SANDBOX=1`. |
| `GET /api/receipts/:id`, `POST /api/receipts/verify` | Public receipt lookup with verification QR; signature and field verification with optional tamper test. |
| `GET /api/banks`, `POST /api/banks/resolve` | Lists Nigerian NUBAN banks (live Paystack list with fallback) and resolves a 10-digit account number. |
| `GET /api/payouts`, `POST /api/payouts` | Merchant payout history with pending-transfer reconciliation; atomic debit and bank transfer request. |
| `POST /api/wallet/topup` | Adds demo credit to a buyer wallet up to the configured ceiling. |
| `GET /api/whatsapp/status`, `POST /api/whatsapp/simulate` | WhatsApp link state and local command simulator using the real handler. |
| `POST /api/webhooks/whatsapp` | Signed Twilio form webhook returning TwiML replies for linking, invoices, business rename, balance and greetings. |
| `POST /api/webhooks/paystack` | Signed Paystack events for `charge.success`, `transfer.success`, `transfer.failed` and `transfer.reversed`. |

---

## Repository

| Path | What's in it |
| --- | --- |
| [`app/`](app) | Next.js pages, route handlers, public verification metadata, webhooks and styles. |
| [`components/`](components) | Landing sections and workspace screens for auth, dashboard, checkout, receipt, verifier, withdrawals and WhatsApp. |
| [`lib/`](lib) | SQLite schema and transactions, money and phone parsing, ML-DSA-65 signing, QR helpers, Paystack and Twilio adapters, and shared services. |
| [`scripts/`](scripts) | Demo seeding, key generation and the 11-check test suite. |
| [`docs/`](docs) | Architecture, API reference, operations guide, submission write-up, walkthrough and committed screenshots. |
| [`public/`](public) | Kova mark, fonts and static assets. |

The [project plan](projectplan.md) records the product thesis, scope and trade-offs. [JUDGE.md](JUDGE.md) is the fast review path. [PROOFS.md](PROOFS.md) holds the reproducible proof matrix.

---

## Run locally

Use Node.js **22.5 or newer** (Node 22.22.2 was used for the recorded build) and npm. From the repository root:

```powershell
npm ci
npm run seed
npm run dev
```

Open <http://localhost:3000>. `.env.local` is optional for the local sandbox demo; copy [`.env.example`](.env.example) only when you need to override defaults or add Paystack/Twilio credentials. Configuration details are in [docs/operations.md](docs/operations.md).

Production-style local check:

```powershell
npm test
npm run build
npm start
```

Health check: <http://localhost:3000/api/health>

On Vercel, SQLite writes to `/tmp/kova.sqlite`, which is ephemeral and per-instance. Use a single persistent Node host with a mounted disk for a lasting demo database, or migrate to Postgres before multi-instance production use.

---

## What's next

- Replace SQLite with Postgres and row-level locking for multi-instance deployments.
- Add merchant-verified Paystack onboarding and scheduled reconciliation jobs.
- Add staff sub-accounts with limited receipt-verifier access.
- Add multi-item invoices, partial payments, refunds and split payments.
- Publish a key-ID history and rotation process for receipt verification keys.
- Add downloadable settlement reports and accounting exports.
- Add WhatsApp catalogue and catalogue-linked invoices after the core flow is stable.

---

## Credits

Host Grotesk typeface, licensed under the SIL Open Font License (`public/fonts/HostGrotesk-OFL.txt`). Kova uses Next.js, React, `@noble/post-quantum`, `@noble/hashes`, `qrcode`, Paystack and Twilio. See [package.json](package.json) for versions. AI coding assistance was used during the hackathon window for implementation, checks and documentation.

---

## Team

Kova is a Zura Hack: Beta Edition entry by [@eminentcodes](https://github.com/eminentcodes).

## License

[MIT](LICENSE).
