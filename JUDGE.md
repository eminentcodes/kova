# Judge's Guide

**Project:** Kova — Instant Naira invoices and ML-DSA-65 receipt verification for Nigerian merchants.

**Event:** Zura Hack: Beta Edition · 7–20 December 2026 · Fintech & payments track.

**Deadline:** 20 December 2026, 23:59 WAT.

## The 60-Second Check

1. Run `npm ci && npm run seed && npm run dev`, then open <http://localhost:3000/login>.
2. Click **Demo merchant** to enter Adeola Tailoring Studio, or sign in manually with `0803 000 0001` and PIN `1234`.
3. Enter `Senator Native Wear` and `25000` in **Create a payment request**. Kova issues an invoice, payment link and QR code.
4. Open the payment link in another browser or private window. Sign in as the buyer (`0803 000 0002`, PIN `1234`) or click **Demo buyer** on `/login`.
5. On `/pay/INV-XXXX`, choose **Kova Wallet** and click **Pay ₦25,000.00 now**. The buyer balance falls by ₦25,000; the merchant balance rises by ₦25,000; a receipt opens.
6. Open `/verify`, enter the receipt ID or open the receipt's verification QR. The result is **VERIFIED & SETTLED**. Click **Test tamper detection** to show **TAMPERED RECEIPT** without changing the stored receipt.

The same flow can be started from `npm run seed`: the demo database contains one settled receipt and one pending invoice.

## Demo Accounts

| Role | Account | Phone | PIN | Starting balance |
| --- | --- | --- | --- | --- |
| Merchant | Adeola Adebayo · Adeola Tailoring Studio | `0803 000 0001` | `1234` | ₦45,000.00 |
| Buyer | Chidi Okafor | `0803 000 0002` | `1234` | ₦100,000.00 |

The login page creates these accounts on first use. New buyer accounts receive ₦100,000 in demo credit. Demo top-ups add ₦50,000 per click.

## What To Inspect

| Question | Where to look |
| --- | --- |
| Does the money move atomically? | `lib/services/settlement.ts` and test 4 in `scripts/test-kova.mjs` |
| Can an invoice be paid twice? | `settleInvoice()` returns the existing receipt when status is already `SETTLED` |
| Can a buyer pay their own invoice? | `self_payment` guard in `lib/services/settlement.ts` |
| Is the receipt actually signed? | `lib/pqc.ts`; ML-DSA-65 context is `kova-receipt-v1`; canonical JSON uses sorted keys |
| Does the verifier check more than the signature? | `verifyReceipt()` in `lib/services/receipts.ts` cross-checks receipt and invoice fields before returning valid |
| Is the public key discoverable? | `GET /api/pqc` and `GET /.well-known/kova-pqc.json` |
| Does WhatsApp share the same service layer? | `lib/services/whatsapp.ts` calls `createInvoice()` from `lib/services/invoices.ts`; the simulator calls `/api/whatsapp/simulate` |
| Do Paystack callbacks and payouts reconcile safely? | `app/api/payments/verify/route.ts` checks reference/currency/amount; `lib/services/payouts.ts` verifies pending transfers and restores failed balances |
| Is the bank rail honest about sandbox mode? | `lib/paystack.ts`, `lib/sandbox.ts`, `app/api/payments/*`, `components/workspace/Pay.tsx` |
| Were the old chain-era layers removed? | `npm test` includes a source guard in `scripts/test-kova.mjs`; `package.json` has no chain client or contract compiler |

## What Is Real In This Build

- **Real local ledger:** SQLite tables for users, invoices, receipts and payouts, with integer kobo arithmetic and transactions.
- **Real cryptography:** ML-DSA-65 keys, signatures and verification run in the Node server.
- **Real web app:** Next.js App Router pages and API handlers cover the merchant desk, buyer checkout, receipt, verifier, withdrawal flow and WhatsApp simulator.
- **Real webhook validation:** Paystack HMAC-SHA512 and Twilio request signatures have unit coverage.
- **Real adapter contracts:** Paystack bank listing, NUBAN resolution, transaction verify, transfer verify/refund and Twilio outbound delivery/signature checks run against a local mock HTTP server in test 10.

## What Is Sandboxed By Default

- No Paystack keys are included. The guest bank tab shows a deterministic sandbox virtual account and a clearly labelled **Simulate bank confirmation** button.
- No Twilio credentials are included. The WhatsApp simulator exercises the same command service locally; outbound messages are logged instead of sent.
- Bank account resolution and withdrawals use deterministic sandbox responses until Paystack credentials are configured.
- The live Paystack path uses hosted checkout. Kova does not claim to create NUBAN accounts directly.

The app's `/api/health` endpoint reports whether Paystack and WhatsApp credentials are configured, including Paystack `test`/`live` mode. Real keys and public webhook URLs still need to be supplied by the operator before live money or WhatsApp messages move.

## Test And Build

```powershell
npm test
npm run build
```

`npm test` runs eleven Node checks plus `tsc --noEmit`. The checks cover kobo parsing, signup and PIN hashing, invoice creation, atomic wallet settlement, ML-DSA-65 tamper detection, sandbox bank settlement, withdrawals, WhatsApp linking and commands, webhook signatures, live Paystack/Twilio adapter contracts against a local mock and the source guard. The production build was verified with Next.js 15.5.

## How This Maps To Judging

| Criterion | Evidence |
| --- | --- |
| **Impact (25%)** | A merchant can quote, collect and prove a Naira payment without trusting a customer's screenshot or sharing an account number. Third-party payers use the same link. |
| **Execution (25%)** | Working routes, atomic ledger, signed receipts, verifier, withdrawal flow, WhatsApp command layer and tests. Sandbox mode keeps the demo runnable without credentials. |
| **Design (25%)** | The existing Kova paper, forest-green and lime identity is preserved. The product screens follow the same receipt and ledger language rather than introducing a separate dashboard style. |
| **Pitch (25%)** | The story is one counter transaction: quote, share, settle, sign, verify. See [docs/walkthrough.md](docs/walkthrough.md) and [docs/submission.md](docs/submission.md). |

## Honest Boundaries

ML-DSA-65 proves that Kova signed a particular settlement record. It does not replace bank reconciliation or prove independent bank finality. The default demo does not process a live bank debit. The local SQLite database is suitable for a single-node hackathon demo; a multi-instance deployment needs a shared database.

## Other Documents

- [README.md](README.md) — product overview and setup
- [PROOFS.md](PROOFS.md) — reproducible verification checks
- [docs/architecture.md](docs/architecture.md) — system design
- [docs/api.md](docs/api.md) — endpoint reference
- [docs/operations.md](docs/operations.md) — configuration and live gateway notes
- [docs/submission.md](docs/submission.md) — hackathon write-up
