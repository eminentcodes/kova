# Verification And Proofs

This file lists what can be checked from the repository itself. The default demo uses local SQLite and labelled sandbox rails; it does not claim a live external bank payment.

## Reproduce The Automated Checks

```powershell
npm ci
npm test
npm run build
```

`npm test` runs `scripts/test-kova.mjs` followed by `tsc --noEmit`. The current suite passes 11 checks:

| # | Check | What It Proves |
| --- | --- | --- |
| 1 | Money parsing and formatting use integer kobo | Naira strings convert without floating-point arithmetic; invalid and zero amounts fail |
| 2 | Signup normalises phone, hashes PIN, gives buyer demo credit, rejects duplicates | Phone normalization, scrypt PIN storage, opening demo balance and duplicate protection |
| 3 | Merchant creates a locked Naira invoice and rejects invalid amounts | Invoice IDs, item validation, amount bounds and merchant-only creation |
| 4 | Wallet settlement is atomic, idempotent, blocks self-payment and insufficient funds | Debit, credit, status update and receipt insert share one transaction; a retry cannot double-charge |
| 5 | ML-DSA-65 receipts verify and reject edited amounts or canonical mutation | Signature verification is tied to the canonical payload and truthful field values |
| 6 | Sandbox bank transfer settles a pending invoice and issues a receipt | The guest rail reaches the same `settleInvoice()` path and receipt engine |
| 7 | Bank resolution and withdrawal sandbox debit, record, reject excess and refund failures | Merchant payout balance accounting and failure recovery |
| 8 | WhatsApp links accounts, creates invoices, onboards unknown senders and queues receipts | The WhatsApp command service shares invoice creation and settlement notifications |
| 9 | Paystack HMAC and Twilio signatures reject altered payloads | Webhook request authentication works and rejects modified bodies |
| 10 | Live Paystack and Twilio adapters complete checkout, payout sync and WhatsApp delivery against a local HTTP mock | Bank listing, NUBAN resolution, transaction init/verify, signed receipt delivery with payer phone, transfer reconciliation/refund and Twilio auth/error handling follow the live request contracts |
| 11 | Repository source contains no chain-era identifiers | Product code, scripts and dependencies contain no legacy distributed-ledger layer |

## Receipt Signature Proof

The signing code is in [`lib/pqc.ts`](lib/pqc.ts). The signing sequence is:

1. Build the receipt object with `amountKobo`, `invoiceId`, `merchant`, `receiptId`, `status` and `timestamp`.
2. Serialise it with `canonicalJson()` from [`lib/format.ts`](lib/format.ts), which sorts object keys recursively.
3. Encode the resulting JSON string as UTF-8.
4. Sign the bytes with `ml_dsa65.sign(message, secretKey, { context: "kova-receipt-v1" })`.
5. Store the Base64 signature alongside the canonical payload in `receipts`.

A specimen canonical payload looks like this:

```json
{"amountKobo":2500000,"invoiceId":"INV-8492","merchant":"Adeola Tailoring Studio","receiptId":"RCP-9921","status":"SETTLED","timestamp":"2026-12-18T10:15:00.000Z"}
```

The actual receipt page exposes the stored payload and full Base64 signature in **Inspect seal**. The signing public key is available at:

- `GET /api/pqc`
- `GET /.well-known/kova-pqc.json`

The response declares `ML-DSA-65`, `NIST FIPS 204`, the key ID, Base64 public key, `kova-receipt-v1` context and sorted-key JSON canonicalization.

## Tamper Test Proof

Open any settled receipt and go to `/verify/[receiptId]`.

1. The verifier returns **VERIFIED & SETTLED**.
2. Click **Test tamper detection**. The client submits the same receipt ID with an edited `tamperedAmountNaira` value.
3. The server signs nothing new. It constructs an edited copy of the payload in memory, verifies the original signature against the edited canonical bytes and returns an invalid result.
4. The page shows **TAMPERED RECEIPT** and explains that the signature does not match the edited payload.
5. Click **Verify original receipt** to return to **VERIFIED & SETTLED**.

The stored receipt row is untouched through this test.

## Atomic Ledger Proof

The ledger path is in [`lib/services/settlement.ts`](lib/services/settlement.ts) and [`lib/db.ts`](lib/db.ts):

- `withTransaction()` opens `BEGIN IMMEDIATE` and commits or rolls back the whole operation.
- A wallet payment checks the invoice is pending, then uses a conditional debit: `UPDATE users SET wallet_balance_kobo = wallet_balance_kobo - ? WHERE id = ? AND wallet_balance_kobo >= ?`.
- A missing debit row returns `insufficient_funds` and rolls back the transaction.
- The merchant credit, invoice status change and receipt insert are in the same transaction.
- A retry on a `SETTLED` invoice returns the existing receipt ID with `alreadySettled: true`.

## Withdrawal Proof

The payout path is in [`lib/services/payouts.ts`](lib/services/payouts.ts):

- Only a merchant can withdraw.
- The amount must be at least ₦100 and no more than the available balance.
- Account resolution runs before the balance debit.
- The debit and `PROCESSING` payout row are written in one transaction.
- In sandbox mode the row becomes `SUCCESS` with a `SBX-WDR-...` reference.
- With Paystack configured, each transfer uses a unique `KOVA-WDR-<payoutId>-<token>` reference. Immediate success/completed states become `SUCCESS`; immediate failure/abandonment/reversal marks `FAILED` and restores the merchant balance.
- Pending payouts remain `PROCESSING`. `GET /api/payouts` reconciles pending transfers through Paystack `/transfer/verify/:reference`, and the withdrawal screen polls while live payouts are pending.

## WhatsApp Proof

The WhatsApp pathway is in [`lib/services/whatsapp.ts`](lib/services/whatsapp.ts):

- `LINK-XXXX` links a Nigerian WhatsApp number to an existing account, clears the one-time code and replies in the same chat.
- An unknown sender who sends `Hi` gets a merchant profile with a generated PIN and dashboard login link.
- `Invoice 25000 Senator Native Wear` calls the same `createInvoice()` service used by the web dashboard.
- `Business ...` renames the merchant; `Balance` reports the wallet balance.
- Settlement notifications go to the linked merchant, a linked signed-in payer and any guest payer phone supplied at checkout.
- With Twilio credentials, inbound requests are checked with the `X-Twilio-Signature` helper in [`lib/twilio.ts`](lib/twilio.ts). Without credentials, the simulator runs the same handler and logs simulated outbound messages.

## Screenshots

The committed screenshots show the running Web2 build:

- [`docs/readme/landing-desktop.png`](docs/readme/landing-desktop.png)
- [`docs/readme/landing-mobile.png`](docs/readme/landing-mobile.png)
- [`docs/readme/dashboard-desktop.png`](docs/readme/dashboard-desktop.png)
- [`docs/readme/checkout-desktop.png`](docs/readme/checkout-desktop.png)
- [`docs/readme/receipt-desktop.png`](docs/readme/receipt-desktop.png)
- [`docs/readme/verify-desktop.png`](docs/readme/verify-desktop.png)

## Sandbox Disclosure

The committed repository does not include Paystack or Twilio secrets. The default judge path therefore uses:

- Kova Wallet for an instant local Naira settlement;
- the labelled sandbox bank rail for the guest checkout path;
- the labelled sandbox bank resolver and payout path for withdrawals;
- the in-app WhatsApp simulator.

When an operator adds live credentials, the same routes switch to Paystack hosted checkout, live bank listing and NUBAN resolution, callback verification, transfer recipients with pending-status reconciliation, and Twilio webhook validation/outbound delivery. Live behavior depends on the operator's gateway account, webhook configuration and available balance.

Test 10 exercises those adapter paths against a local mock HTTP server. It does not contact Paystack or Twilio and does not require real credentials; it verifies request shape, signature checks, idempotency and failure handling before production keys are supplied.
