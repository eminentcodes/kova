# Kova — Zura Hack: Beta Edition Project Plan

**Tagline:** Instant Naira invoices. Tamper-proof receipts.

**Event:** Zura Hack: Beta Edition (online, 7–20 December 2026, WAT)

**Deadline:** Sunday, 20 December 2026, 23:59 WAT

**Track:** Fintech and payments

**Prize pool:** $1,000 total — $500 first, $300 second, $200 third

**Judging (equal weight):** Impact 25% · Execution 25% · Design 25% · Pitch 25%

**Deliverables:** public code repository, write-up, and a demo video of 2 minutes or less posted publicly on X with `#zurahack` tagging `@zura_hack`

**Rules that shape the build:** all code must be written during the hackathon window (7–20 Dec 2026); open-source libraries, public APIs and AI tools are allowed and credited; one project per team; repository and X post must stay public until winners are announced.

**Status:** Web2 product implemented on 18 December 2026. Documentation and verification complete; final public push, deployment choice and X video remain.

**Architecture reference:** this document and [docs/architecture.md](docs/architecture.md)

**Event page:** <https://www.zura.com.ng/hackathon/beta-edition>

---

## 1. Product Thesis

### 1.1 What is Kova?

Kova is a payment and cryptographic receipt verification platform for Nigerian retail merchants, tailors, artisans and social-commerce vendors. Business happens in chat and at the counter, but money moves through fragmented, manual and easily spoofed bank transfers. Kova turns any Naira quote into a payment link, QR code or WhatsApp invoice, settles the payment through a funded Kova Naira wallet or a Nigerian bank/card rail, and issues an ML-DSA-65 signed receipt after settlement.

**In one sentence:** Kova lets Nigerian businesses issue Naira payment requests by link, QR code or WhatsApp, get paid seamlessly by anyone, and verify every transaction with cryptographic certainty.

### 1.2 Why this fits the Fintech and payments track

The Zura brief asks for better ways to send, save, spend and manage money. Kova covers the merchant side of that loop end to end: quote, share, collect Naira, prove settlement and withdraw to a Nigerian bank. It is not a wallet mock-up or a checkout illustration. Every route maps to an operational step for a Nigerian MSME.

### 1.3 Problem statement

Nigerian merchants still confirm payments by checking a buyer's phone screen, waiting for an SMS alert or asking the business owner to open a bank app. That manual loop creates three failures:

**A. Fake transfer alerts and edited screenshots**

For many small businesses, handover depends on a screenshot or a claimed alert rather than a settlement record the merchant controls. Network delays make the gap wider: a buyer can show an alert, leave with goods and the merchant later discovers no money arrived.

The working brief included industry fraud totals and a social-engineering percentage from third-party reports. Those figures were not independently verified in this workspace, so this repository does not repeat them as fact. If the final submission uses a statistic, cite the original NIBSS, CBN or other primary report and verify the exact number, period and definition first.

**B. Inter-bank delays and manual account entry errors**

A customer standing at a counter can wait 15 to 30 minutes for an inter-bank transfer alert. Reading a 10-digit NUBAN aloud or pasting it into chat also creates transposition and wrong-recipient errors. The merchant has to choose between holding the customer or releasing goods before the money is confirmed.

The working brief also referenced the 2026 State of Inclusive Instant Payment Systems report for payment-failure and reduced-usage percentages. Those figures are not reproduced here without checking the primary report.

**C. The third-party payer and WhatsApp disconnect**

Social commerce runs on WhatsApp, but WhatsApp has no native Naira checkout flow. Many retail sales also involve a proxy payer: an aunt collects an item while a parent pays from work, or an assistant picks up supplies for a boss. Today this becomes a relay race of account numbers, screenshots and phone calls: the shop shares an account number, the payer transfers, the payer sends a screenshot, the buyer shows it at the counter, and an attendant still calls the owner to confirm.

### 1.4 How Kova solves each gap

| Pain point | Current workaround | Kova behavior |
| --- | --- | --- |
| Fake or edited transfer alerts | Buyer shows a screenshot or SMS; merchant inspects a phone | Kova issues an ML-DSA-65 signed receipt only after its settlement service confirms the payment. Any edited field fails verification. |
| Staff cannot see the owner's bank app | Attendant calls the owner or trusts a screenshot | Any staff member can open `/verify`, scan the receipt QR or enter the receipt ID and see **VERIFIED & SETTLED** without bank access. |
| Third-party or proxy payers | Copy and paste a 10-digit account number through chat | The merchant shares one payment link or QR code. The payer pays from wallet or guest bank rail with no account number typed by hand. |
| Wrong amount or wrong account | Payer types digits or sends a rounded amount | The payment request locks the exact Naira amount and the merchant's Kova balance destination. |
| Manual confirmation delays | Wait for an SMS while holding the customer | Kova Wallet settlement completes inside one local transaction; guest rail settlement arrives from webhook or labelled sandbox confirmation. |

### 1.5 Who it is for

- Tailors, fashion studios and artisans taking orders in person or on WhatsApp.
- Small retail shops and electronics sellers who hand over goods at a counter.
- Social-commerce vendors who quote in chat and collect by transfer.
- Businesses with frontline staff who need to verify payment without the owner's bank login.

### 1.6 What Kova is not

- It is not a bank or a licensed deposit-taking institution.
- It is not an independent card acquirer or USSD aggregator; the live guest rail uses Paystack hosted checkout.
- It is not a distributed-ledger product, token or browser-wallet experience.
- It is not a replacement for gateway reconciliation or independent bank settlement finality.

---

## 2. Product Scope

### 2.1 Dual Naira payment rails

**Rail A: Funded Kova Naira Wallet**

- A buyer holds a pre-funded Naira balance inside Kova.
- Buyer signup gives ₦100,000 in demo credit; the checkout page can top up another ₦50,000 at a time.
- Clicking **Pay ... now** debits the buyer, credits the merchant, marks the invoice settled and creates the signed receipt in one SQLite transaction.
- Settlement is local, instant and idempotent.

**Rail B: Guest bank transfer / card**

- A payer without a Kova account opens the same payment link.
- When Paystack credentials are absent, Kova shows a deterministic sandbox virtual account and a labelled **Simulate bank confirmation** control.
- When Paystack is configured, Kova calls Paystack transaction initialization and redirects to hosted checkout for bank transfer, card or USSD.
- The Paystack `charge.success` webhook or the server-side return callback (`POST /api/payments/verify`) checks reference ownership, NGN currency and exact amount before settling through the same `settleInvoice()` service.

### 2.2 End-to-end user journey

1. **Merchant creates request.** The merchant opens `/dashboard`, enters an item and Naira amount, and clicks **Create payment request**. Kova returns a payment link and QR code.
2. **Buyer opens checkout.** The buyer or proxy payer opens `/pay/INV-XXXX` and sees the verified business name, item description and locked Naira total.
3. **Payment settles.** The buyer uses Kova Wallet or the guest bank/card rail. The merchant balance is credited only after the settlement path completes.
4. **Receipt is signed.** Kova canonicalises the receipt fields and signs them with ML-DSA-65. The buyer and merchant can open `/receipt/RCP-XXXX` and share the verification link.
5. **Staff verifies.** An attendant opens `/verify`, scans the QR or enters the receipt ID. The result is green **VERIFIED & SETTLED** or red **TAMPERED RECEIPT**.
6. **Merchant withdraws.** The merchant opens `/dashboard/withdraw`, resolves a 10-digit NUBAN, requests a payout and sees payout history update.

### 2.3 MVP modules

| Module | Route | Key behavior |
| --- | --- | --- |
| Public site | `/` | Preserved Kova visual identity; updated Naira and ML-DSA-65 copy, links and diagrams |
| Auth | `/login`, `/signup` | Phone + PIN accounts, judge demo buttons, buyer demo credit, merchant WhatsApp link code |
| Merchant dashboard | `/dashboard` | Balance, quick invoice form, link + QR, ledger and business actions |
| Buyer wallet / checkout | `/pay/[id]` | Kova Wallet tab, guest bank/card tab, top-up, receipt links |
| Receipt | `/receipt/[id]` | Settled receipt, QR, seal inspector, JSON download |
| Public verifier | `/verify`, `/verify/[receiptId]` | Receipt ID lookup, optional camera QR scan, tamper test |
| Withdrawals | `/dashboard/withdraw` | Bank list, NUBAN resolution, decimal Naira withdrawal, history |
| WhatsApp desk | `/dashboard/whatsapp` | Link code, deep link, chat simulator, command reference |

### 2.4 Explicitly out of scope for the hackathon

- Any distributed-ledger layer, contract deployment, token balance, browser wallet connection or chain-fee logic.
- Multi-item carts, split bills, partial payments, refunds and subscriptions.
- Staff sub-accounts, role-based approval workflows and accounting exports.
- Live production KYC, merchant underwriting or card acquiring outside the Paystack adapter.
- Multi-instance database architecture.

---

## 3. Technical Architecture

### 3.1 Stack

- **Runtime:** Node.js 22 (built-in `node:sqlite` requires Node 22.5 or newer).
- **Web:** Next.js 15.5 App Router, React 19, TypeScript.
- **Styling:** existing Kova CSS system with Tailwind/PostCSS tooling; existing stylesheet preserved.
- **Persistence:** SQLite in WAL mode, foreign keys on, integer kobo money.
- **Receipt cryptography:** `@noble/post-quantum` 0.7.1 (ML-DSA-65, NIST FIPS 204) and `@noble/hashes`.
- **QR:** `qrcode`.
- **Optional gateways:** Paystack for NGN hosted checkout, bank resolution and transfers; Twilio for WhatsApp.

### 3.2 System layers

```text
+-------------------------------------------------------------------------+
|                         EXPERIENCE LAYER (Next.js / React)              |
|  [Landing]   [Merchant Dashboard]   [Buyer Checkout]   [Attendant Verify] |
|              - Balance + QR + ledger  - Wallet tab      - QR camera scan  |
|              - Withdraw to bank       - Bank/Card tab   - Tamper test     |
|              - WhatsApp link + sim                                        |
+----------------------------+--------------------------------------------+
                             |  pages + JSON route handlers
                             v
+-------------------------------------------------------------------------+
|                      APPLICATION + SERVICE LAYER (Node)                 |
|  auth/session   |  users   |  invoices + settlement  |  receipts/verify   |
|  payouts        |  WhatsApp command service  |  Paystack adapter          |
+-------+----------------------+----------------------+---------------------+
        |                      |                      |
--------v------+   +-----------v---------+   +--------v------------------+
| SQLite (kobo) |   | ML-DSA-65 engine    |   | Paystack / Twilio / QR    |
| users         |   | canonical payload   |   | NGN checkout + webhook    |
| invoices      |   | sign / verify       |   | bank resolve + transfers   |
| receipts      |   | key discovery       |   | WhatsApp replies           |
| payouts       |   | tamper checks       |   |                            |
| meta          |   |                     |   |                            |
+---------------+   +---------------------+   +---------------------------+
```

The UI never talks to a gateway directly. Webhooks, the web dashboard and the WhatsApp simulator share the same service functions, and every settlement path enters one idempotent `settleInvoice()` function. See [docs/architecture.md](docs/architecture.md) and [docs/architecture.svg](docs/architecture.svg).

### 3.3 Database schema

All money is stored as integer **kobo** (₦1 = 100 kobo), never floating point.

```sql
CREATE TABLE users (
  id                    TEXT PRIMARY KEY,
  full_name             TEXT NOT NULL,
  business_name         TEXT,
  phone_number          TEXT NOT NULL UNIQUE,
  role                  TEXT NOT NULL CHECK (role IN ('MERCHANT', 'BUYER')),
  wallet_balance_kobo   INTEGER NOT NULL DEFAULT 0 CHECK (wallet_balance_kobo >= 0),
  pin_hash              TEXT NOT NULL DEFAULT '',
  bank_code             TEXT,
  bank_name             TEXT,
  account_number        TEXT,
  account_name          TEXT,
  whatsapp_linked       INTEGER NOT NULL DEFAULT 0 CHECK (whatsapp_linked IN (0, 1)),
  whatsapp_number       TEXT UNIQUE,
  whatsapp_link_code    TEXT UNIQUE,
  created_at            TEXT NOT NULL
);

CREATE TABLE invoices (
  id                TEXT PRIMARY KEY,
  merchant_id       TEXT NOT NULL REFERENCES users(id),
  item_description  TEXT NOT NULL,
  amount_kobo       INTEGER NOT NULL CHECK (amount_kobo > 0),
  status            TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SETTLED')),
  payment_rail      TEXT CHECK (payment_rail IN ('KOVA_WALLET', 'BANK_TRANSFER')),
  gateway_ref       TEXT,
  payer_id          TEXT REFERENCES users(id),
  payer_name        TEXT,
  created_at        TEXT NOT NULL,
  settled_at        TEXT
);

CREATE TABLE receipts (
  id                 TEXT PRIMARY KEY,
  invoice_id         TEXT NOT NULL UNIQUE REFERENCES invoices(id),
  canonical_payload  TEXT NOT NULL,
  mldsa_signature    TEXT NOT NULL,
  key_id             TEXT NOT NULL,
  algorithm          TEXT NOT NULL DEFAULT 'ML-DSA-65',
  issued_at          TEXT NOT NULL
);

CREATE TABLE payouts (
  id              TEXT PRIMARY KEY,
  merchant_id     TEXT NOT NULL REFERENCES users(id),
  amount_kobo     INTEGER NOT NULL CHECK (amount_kobo > 0),
  bank_code       TEXT NOT NULL,
  bank_name       TEXT NOT NULL,
  account_number  TEXT NOT NULL,
  account_name    TEXT NOT NULL,
  transfer_ref    TEXT,
  transfer_code   TEXT,
  status          TEXT NOT NULL DEFAULT 'PROCESSING' CHECK (status IN ('PROCESSING', 'SUCCESS', 'FAILED')),
  failure_reason  TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);

CREATE TABLE meta (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);
```

Indexes cover invoice merchant, payer and gateway reference lookups and payout merchant and transfer reference lookups. `meta` stores generated bootstrap values when environment variables are absent: the ML-DSA-65 keypair and fallback session secret.

### 3.4 Core engines

#### A. Atomic kobo ledger

- Every Naira input is parsed from a string or number into integer kobo without floating-point math.
- Wallet payment runs inside `BEGIN IMMEDIATE ... COMMIT`: check pending, conditional debit, merchant credit, invoice status and receipt insert. Any failure rolls the whole operation back.
- `settleInvoice()` is idempotent: a settled invoice returns its existing receipt instead of crediting again.
- Withdrawals debit the merchant inside a transaction before calling the payout rail. A failed transfer marks the payout `FAILED` and restores the balance.

#### B. ML-DSA-65 receipt engine

- **Keys:** `PQC_PUBLIC_KEY_BASE64`, `PQC_SECRET_KEY_BASE64` and `PQC_KEY_ID` come from environment variables. If absent in local demo mode, one keypair is generated into `meta` on first use.
- **Public key:** `GET /api/pqc` and `GET /.well-known/kova-pqc.json`.
- **Canonical payload:** sorted-key JSON encoded as UTF-8:

  ```json
  {"amountKobo":2500000,"invoiceId":"INV-8492","merchant":"Adeola Tailoring Studio","receiptId":"RCP-9921","status":"SETTLED","timestamp":"2026-12-18T10:15:00.000Z"}
  ```

- **Context:** `kova-receipt-v1`.
- **Signing:** `ml_dsa65.sign(message, secretKey, { context })` returns a Base64 signature stored with the receipt.
- **Verification:** recompute and compare canonical payload, verify the signature, and cross-check every field against the invoice and receipt rows. Any edit to amount, merchant, timestamp or status fails.
- **Tamper demo:** `/verify` sends an edited amount against the stored signature in memory and returns **TAMPERED RECEIPT** without changing the stored record.

#### C. Paystack inflows and outflows

- **Inflow (guest rail):** `POST /api/payments/initialize` creates an NGN Paystack transaction when configured and stores optional guest payer phone metadata. Settlement is accepted through the signed `charge.success` webhook (HMAC-SHA512 over the raw body) or the return callback at `POST /api/payments/verify` (Paystack `/transaction/verify/:reference`). Both check reference ownership, NGN currency and exact amount before `confirmBankTransfer()`.
- **Sandbox fallback:** without keys, the checkout shows a deterministic sandbox account and a **Simulate bank confirmation** action. The UI labels it as sandbox.
- **Bank resolution:** `GET /api/banks` reads and caches Paystack's NGN NUBAN bank list when configured, falling back to the built-in list; `POST /api/banks/resolve` uses Paystack or a deterministic sandbox resolver.
- **Payouts:** `POST /api/payouts` validates balance, resolves the NUBAN, debits atomically, creates a `PROCESSING` payout, and calls Paystack recipient + transfer with a unique `KOVA-WDR-...` reference when configured. Webhooks or `GET /api/payouts` verification reconcile the payout to `SUCCESS` or `FAILED`; failed payouts restore the balance.

#### D. WhatsApp gateway and account linking

- Signup generates `LINK-XXXX` and a pre-filled deep link `https://wa.me/<bot>?text=LINK-XXXX`.
- Sending the code to `POST /api/webhooks/whatsapp` links the sender number, clears the code and replies in chat.
- `Invoice 25000 Senator Native Wear` calls the same `createInvoice()` service as the dashboard and replies with the payment link.
- `Business New Name`, `Balance` and `Hi` round out the merchant commands.
- An unknown sender who sends `Hi` gets a starter merchant profile and a generated PIN.
- `notifySettledReceipt()` sends the signed receipt link to the linked merchant, a linked signed-in payer and any guest payer phone supplied at checkout.
- With Twilio configured, inbound webhooks validate `X-Twilio-Signature` using `NEXT_PUBLIC_APP_URL` or forwarded protocol/host headers, and outbound failures are logged without rolling back settlement.

#### E. Auth and sessions

- Phone numbers normalize to E.164 (`+234...`).
- PINs are 4 to 6 digits and stored with salted scrypt hashes.
- Sessions are signed HMAC-SHA256 `HttpOnly` cookies (`SameSite=Lax`, 7-day expiry, `Secure` in production).
- A `SESSION_SECRET` env value is used when present; otherwise a generated secret is stored in `meta`.
- Buyer signup credits ₦100,000 demo balance once. Judge demo accounts are created on first use.

---

## 4. UI Preservation Brief

The user instruction for this revamp was explicit: **do not redesign the existing Kova frontend**. Preserve the original paper, forest-green and lime editorial identity. Update only copy, layout text, diagrams, images and icons needed for the Web2 payment story. Do not change existing styling tokens or rewrite the stylesheet.

Actual tokens preserved in the existing CSS:

- Surface: `#f8f9f5`, panel `#fffefa`.
- Forest: `#0b4032`.
- Lime highlight: `#e2f477`.
- Body and muted ink: `#14251c`, `#556258`.
- Rules and tint: `#d9dfd5`, `#f2f4ee`.
- Type: existing Host Grotesk local variable font, with system monospace for IDs, kobo figures and signatures.

The original `app/(workspace)/desk.css` file was restored to its committed version. New Web2 control styles live in `components/workspace/web2.css`, so the existing stylesheet remains untouched. Landing components were updated in place with Naira and ML-DSA-65 content while preserving their classes, layout and artwork structure.

Pre-ship checks for any future UI work:

- Keep existing Kova components and CSS selectors rather than starting a new visual system.
- No purple gradients, glow effects, emoji labels or generic three-card marketing grids.
- Preserve focus-visible rings, reduced-motion handling, mobile layouts and readable contrast.
- Keep screenshots current in `docs/readme/` before publishing.

---

## 5. Legacy Layer Removal

The old chain-era layer has been removed from the working tree, not archived in the new product:

- contract sources, compiler scripts, deployment manifests and ABI files are gone;
- chain client and sponsorship helpers are gone;
- old chain checkout, claim and activity routes and components are gone;
- old chain API routes and scripts are gone;
- removed legacy chain packages no longer appear in `package.json` or `package-lock.json`;
- local media from the previous demo remains ignored on disk and is never committed.

`scripts/test-kova.mjs` includes a source guard that scans `app/`, `components/`, `lib/`, `scripts/` and `package.json` for legacy chain identifiers. The codebase has no token, contract, wallet-connection or network-fee layer. ML-DSA-65 remains as receipt cryptography only.

---

## 6. Implementation Status

| Area | Status |
| --- | --- |
| Web2 app routes and workspace shell | Implemented |
| Phone + PIN auth, sessions, demo accounts | Implemented |
| Integer-kobo SQLite schema and transaction helpers | Implemented |
| Invoice creation, lookup and ledger | Implemented |
| Kova Wallet settlement | Implemented and tested |
| Guest sandbox bank rail | Implemented and tested |
| Paystack hosted checkout, callback verify, live bank list/resolve, webhook, payout sync | Implemented and tested against local mock; live keys not configured |
| ML-DSA-65 signing, key discovery, verification, tamper test | Implemented and tested |
| Receipt page, QR, seal inspector, JSON export | Implemented |
| Merchant withdrawal + payout history | Implemented and tested in sandbox |
| WhatsApp linking, commands, simulator, notifications | Implemented and tested |
| Twilio signed webhook, link/command flow, receipt delivery + failure logging | Implemented and tested against local mock; live keys not configured |
| No-legacy-layer source guard | Implemented and passing |
| Tests, TypeScript, production build | Passing |
| Docs, architecture SVG, screenshots | Complete |
| Public repo clean history and push | Pending final audit |
| Demo video recorded and posted on X | Pending user action |

---

## 7. Demo Script (90–120 Seconds)

1. **0:00–0:15 — Hook.** "At a Nigerian counter, merchants still release goods based on a customer's phone screen. Kova turns a Naira quote into one payment link and one signed receipt." Show the landing hero and settlement specimen.
2. **0:15–0:35 — Merchant invoice.** Sign in as Adeola Tailoring Studio. Create `Senator Native Wear` for ₦25,000. Show the payment link and QR code.
3. **0:35–0:55 — Proxy payer checkout.** Open the link in a second window. Show the buyer balance of ₦100,000 and the bank/card tab. Pay with Kova Wallet.
4. **0:55–1:15 — Signed receipt.** Open the ML-DSA-65 receipt and the seal inspector. Show the canonical payload, signature preview and verification QR.
5. **1:15–1:35 — Attendant verifier.** Open `/verify`, show **VERIFIED & SETTLED**, click **Test tamper detection**, show **TAMPERED RECEIPT**, then restore the original.
6. **1:35–1:50 — WhatsApp.** Create the same kind of invoice from `/dashboard/whatsapp` using `Invoice 18000 Ankara Two-Piece`.
7. **1:50–2:00 — Withdrawal.** Open `/dashboard/withdraw`, resolve a 10-digit NUBAN and withdraw to a Nigerian bank in sandbox mode.

End card: repository URL, `#zurahack`, `@zura_hack`.

Do not quote unverified industry statistics in the video. Use the concrete counter workflow.

---

## 8. Verification Plan

| Check | How it is verified |
| --- | --- |
| Atomic kobo ledger | `npm test`: buyer debit + merchant credit + invoice status + receipt insert in one transaction; insufficient balance and self-payment rejected; retry idempotent |
| ML-DSA-65 receipt | `npm test`: stored receipt verifies; edited amount and canonical mutation fail; unknown receipt returns not found |
| Withdrawals | `npm test`: resolution, balance debit, payout row, insufficient balance rejection, failed rail restores balance |
| WhatsApp linking + commands | `npm test`: link code links and clears; `Invoice 25000 Senator Native Wear` creates the right kobo invoice; unknown sender onboards |
| Webhook security | `npm test`: Paystack HMAC-SHA512 and Twilio signatures accept valid requests and reject altered payloads |
| Legacy layer removed | `npm test`: source guard passes across app, components, lib, scripts and package.json |
| Types | `npm test` runs `tsc --noEmit` |
| Production build | `npm run build` |
| Live app | Local browser checks on landing, login, dashboard, checkout, receipt, verifier, WhatsApp, withdraw and mobile layouts |
| Visual preservation | Screenshots in `docs/readme/` and unchanged `app/(workspace)/desk.css` |

---

## 9. Risks and Mitigations

| Risk | Mitigation |
| --- | --- |
| No live Paystack/Twilio keys at judging | Labelled sandbox rails and in-app simulator share the same service paths. Live adapters activate through env with no code edits. |
| Network unavailable on demo day | Wallet rail, receipt signing/verification, sandbox bank rail and withdrawal all run locally. |
| SQLite on Vercel is ephemeral | Documented clearly; use a single persistent Node host for a durable demo or migrate to Postgres for production. |
| Overstating receipt proof | Docs state that ML-DSA-65 proves Kova signed the settlement record, not independent bank finality. |
| Unverified problem statistics | Removed from public docs until primary report citations are checked. |
| UI drift from the user's existing design | Existing stylesheet restored; copy and diagrams only; screenshots reviewed before publish. |
| Deadline pressure | Core scope frozen. Only checks, docs, clean publish and video remain. |

---

## 10. Submission Checklist

- [x] Web2 Kova implementation with no legacy chain layer
- [x] Existing visual styling preserved
- [x] `npm test` passing (11 checks + TypeScript)
- [x] `npm run build` passing
- [x] README, judge guide, proofs, architecture, API, operations, submission and walkthrough
- [x] Architecture SVG and screenshots
- [ ] Fresh public GitHub history pushed to `eminentcodes/kova`
- [ ] Demo video of 2 minutes or less posted publicly on X with `#zurahack` and `@zura_hack`
- [ ] Submission form completed with repo and X links

---

## 11. Post-Hackathon Roadmap

- Replace SQLite with Postgres and row-level locking for multi-instance deployments.
- Complete Paystack live onboarding, reconciliation jobs and settlement reports.
- Add staff sub-accounts with scoped verifier roles.
- Add multi-item invoices, partial payments, refunds and split payments.
- Add receipt public key history and rotation by `key_id`.
- Add accounting exports and merchant statements.
- Add a transparency log for published receipt keys and settlement batches.
