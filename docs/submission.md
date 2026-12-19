# Zura Hack Submission Write-Up

## Submission Details

| Field | Entry |
| --- | --- |
| Project | Kova |
| Tagline | Instant Naira invoices. Tamper-proof receipts. |
| Event | Zura Hack: Beta Edition |
| Dates | 7–20 December 2026 |
| Track | Fintech & payments |
| Repository | <https://github.com/eminentcodes/kova> |
| Demo video | Post publicly on X, 2 minutes or less, with `#zurahack` and `@zura_hack` |

## One-Line Pitch

Kova turns any Naira quote into a payment link, QR code or WhatsApp invoice, collects the money through a funded wallet or a Nigerian bank rail, and issues an ML-DSA-65 signed receipt that any staff member can verify in one scan.

## The Problem

At a Nigerian shop counter, payment confirmation often depends on a customer's phone screen. A merchant waits for an SMS alert, checks a bank app or inspects a transfer screenshot before releasing goods. Network delays, edited screenshots and fake alert apps create a gap between what the customer shows and what the business actually received.

The same gap gets worse when the person collecting the item is not the person paying. A parent pays from work while an aunt collects a school uniform. A business owner pays from a bank app while an assistant picks up supplies. Today the shop shares a 10-digit account number by chat, the payer types it, the payer sends a screenshot back, and a sales attendant still has to call the owner to ask whether the money arrived.

There are three operational failures here:

- **Trusting the wrong screen.** A buyer's screenshot is not a settlement record the merchant controls.
- **Losing time to manual confirmation.** Waiting for inter-bank alerts slows down handover and blocks the counter.
- **Typing account numbers by hand.** Copying NUBAN digits between chat, bank apps and paper invites errors and makes proxy payments clumsy.

Kova closes that gap by giving both sides one payment link and one signed receipt.

## The Product

Kova is a payment and receipt-verification desk for Nigerian retail merchants, tailors, artisans and social-commerce vendors.

A merchant can:

- create a locked Naira invoice from `/dashboard`;
- share a payment link, QR code or WhatsApp invoice;
- accept payment from a funded Kova Wallet or from a guest bank/card rail;
- see the settled balance and invoice ledger update;
- withdraw to a Nigerian bank account;
- issue a signed digital receipt to the buyer; and
- verify any receipt from a phone at the door.

The product preserves Kova's paper, forest-green and lime visual language. The work in this submission is concentrated in the infrastructure, routes and services needed for a pure Web2 Naira product.

## How A Counter Sale Works

1. **Quote.** Adeola Tailoring Studio creates an invoice for `Senator Native Wear`, ₦25,000. Kova locks the amount and produces a payment link and QR code.
2. **Share.** The customer scans the QR at the counter, or the aunt at the counter forwards the link to the parent paying from work.
3. **Pay.** The parent signs in as a buyer and pays from a funded Kova Wallet, or opens the guest bank transfer / card tab. In the default demo, the guest rail uses a clearly labelled sandbox confirmation. With Paystack keys, it uses Paystack hosted checkout.
4. **Settle.** Kova runs one atomic SQLite transaction: debit the buyer, credit the merchant, mark the invoice settled and insert the receipt.
5. **Sign.** Kova serialises the receipt fields in sorted-key JSON, signs the UTF-8 bytes with ML-DSA-65 and stores the Base64 signature.
6. **Verify.** An attendant opens `/verify`, scans the receipt QR or types the receipt ID. Kova checks the signature and cross-checks the fields against the settled invoice. The result is a green **VERIFIED & SETTLED** badge. An edited copy fails and shows **TAMPERED RECEIPT**.

## What Is Built

### Merchant Desk

- Naira wallet balance in integer kobo.
- Quick invoice form with item description and Naira amount.
- Payment link and QR code generated on creation.
- Live invoice ledger with pending and settled states.
- Buyer-side invoice lookup and demo wallet top-up.
- WhatsApp linking status and a local command simulator.

### Buyer Checkout

- Verified merchant name, item description and locked Naira total.
- Kova Wallet tab for instant signed-in checkout.
- Bank transfer / Card tab for guest payers and proxy payers.
- Explicit sandbox virtual account when Paystack is not configured.
- Paystack hosted checkout when live keys are configured.
- Receipt and verification links after settlement.

### Cryptographic Receipts

- ML-DSA-65 (NIST FIPS 204) signature over a canonical JSON payload.
- Context label `kova-receipt-v1`.
- Public key discovery at `/api/pqc` and `/.well-known/kova-pqc.json`.
- Receipt page with QR code, truncated signature, full signature inspector and JSON download.
- Public verifier with receipt ID lookup and optional camera QR scan.
- Tamper test that edits an amount in memory and demonstrates signature failure.

### Withdrawals

- Nigerian bank list and 10-digit NUBAN account resolution.
- Atomic merchant balance debit before payout creation.
- Sandbox payout history with `SUCCESS` simulation.
- Paystack transfer recipient and transfer calls when live keys exist.
- Payout failure handling that marks the row `FAILED` and restores the balance.

### WhatsApp Commands

- `LINK-XXXX` account linking from a pre-filled `wa.me` deep link.
- `Invoice 25000 Senator Native Wear` creates the same invoice as the dashboard.
- `Business New Name` updates the merchant business name.
- `Balance` reports the Kova Wallet balance.
- Unknown numbers that send `Hi` receive a starter merchant profile and PIN.
- Settled receipts send a verification link to linked merchant and linked payer WhatsApp numbers.

## What Makes This A Fintech Product

The build covers the full payment loop rather than a mock checkout screen:

- **Issue money requests** in Naira with exact amounts and stable invoice IDs.
- **Move money** through a funded Naira wallet or a guest bank rail.
- **Keep the ledger consistent** with SQLite transactions and idempotent settlement.
- **Prove settlement** with cryptographic receipts and a public verifier.
- **Cash out** through bank resolution and a payout record.
- **Operate in chat** through WhatsApp commands and notifications.

The design also handles proxy payers by separating the person who collects an item from the person who pays. The payment link is safe to forward because it contains no account number to retype and locks the merchant and amount.

## Technical Stack

- Next.js 15.5 App Router, React 19, TypeScript.
- Node.js 22 with built-in `node:sqlite` in WAL mode.
- `@noble/post-quantum` 0.7.1 for ML-DSA-65 signing and verification.
- `qrcode` for payment and verification QR data URLs.
- Paystack adapter for hosted NGN checkout, callback verification, live bank listing/resolution, transfers and pending-payout reconciliation.
- Twilio adapter for signed WhatsApp webhooks and outbound replies/receipts.

The architecture is documented in [architecture.md](architecture.md), the API in [api.md](api.md), and the operation steps in [operations.md](operations.md).

## What Is Sandboxed

The repository does not ship Paystack or Twilio credentials. The default judge path runs in labelled sandbox mode:

- Kova Wallet settlement is real local ledger movement.
- Receipt signing and verification are real ML-DSA-65 operations.
- The guest bank rail uses a deterministic sandbox virtual account and a simulation button.
- The NUBAN resolver returns a deterministic sandbox name.
- Withdrawals create real local payout records and simulate success.
- WhatsApp commands run through the real service handler in the in-app simulator.

When an operator provides Paystack and Twilio credentials, the adapters switch to live HTTP calls and webhook verification. Paystack settlement is accepted through either the signed webhook or the server-side return callback, with reference, NGN currency and exact amount checks. Withdrawals reconcile pending transfers against Paystack and restore failed payouts. The UI and API report which mode is active.

## Receipt Cryptography, Not A Chain

Kova uses ML-DSA-65 as a digital signature for receipt payloads. It is a NIST FIPS 204 post-quantum signature algorithm. It is not a token, not a wallet, not a smart contract and not a blockchain layer.

A valid signature proves that Kova signed the exact receipt fields. It does not prove independent bank finality or replace gateway reconciliation. The receipt page shows the canonical payload and signature so a technical reviewer can inspect what was signed. The verifier cross-checks the signed payload against the stored settlement record, which catches altered amounts and inconsistent database rows.

## Verification

Run:

```powershell
npm ci
npm test
npm run build
```

The eleven automated checks cover kobo arithmetic, signup and PIN hashing, invoice creation, atomic wallet settlement, ML-DSA-65 tamper detection, sandbox bank settlement, withdrawals, WhatsApp linking and commands, webhook signatures, live Paystack/Twilio adapter contracts against a local HTTP mock and a source guard against legacy chain layers.

See [PROOFS.md](../PROOFS.md) for the full proof matrix and reproduction steps.

## Impact

Kova gives a small merchant a simple operating rule: do not release goods on a customer's screenshot. Release them when the merchant's own Kova desk shows the invoice settled and the signed receipt verifies. Staff do not need the owner's bank login. Proxy payers do not need to copy account numbers. The merchant keeps a receipt record for every settled invoice.

The first version targets tailors, artisans, small shops and social-commerce vendors who already take orders by chat but still collect money through manual bank transfers.

## What Comes Next

- Replace SQLite with Postgres and row-level locking for multi-instance deployments.
- Add merchant-verified live Paystack onboarding and reconciliation jobs.
- Add staff sub-accounts with limited verifier access.
- Add multi-item invoices, partial payments, refunds and split payments.
- Publish receipt public keys with a key-ID history and rotation process.
- Add downloadable settlement reports and accounting exports.
- Add WhatsApp catalogue and catalogue-linked invoices after the core payment flow is stable.

## Credits

- Host Grotesk typeface, SIL Open Font License.
- Next.js, React, `@noble/post-quantum`, `@noble/hashes` and `qrcode`.
- Paystack and Twilio for optional live payment and messaging rails.
- AI coding assistance used during the hackathon build for implementation, checks and documentation.
