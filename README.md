<div align="center">

<img src="public/kova-mark.svg" alt="Kova" width="76" height="76">

# Kova

**Instant Naira invoices. Tamper-proof receipts.**

Nigerian merchants quote in Naira, share a link, QR code or WhatsApp message, and get paid by Kova Wallet or bank transfer. Every settled payment produces an ML-DSA-65 signed receipt that any staff member can verify in one scan.

Built for **Zura Hack: Beta Edition** (online, 7–20 December 2026) in the **Fintech & payments** track.

</div>

![Kova landing page](docs/readme/landing-desktop.png)

## What Kova Does

Adeola runs a tailoring studio. A customer's aunt is at the counter, but the parent who ordered the outfit is paying from work. Kova turns the ₦25,000 quote into one payment request. The aunt scans the QR code or forwards the link. The parent pays by Kova Wallet, bank transfer, card or USSD. Kova settles the invoice, credits Adeola's Naira balance and issues a signed receipt. At the door, an attendant scans the receipt QR and sees **VERIFIED & SETTLED** without touching Adeola's bank app.

The product covers the full counter loop:

- **Merchant dashboard**: wallet balance, quick invoice creation, payment link, QR code, live invoice ledger and WhatsApp status.
- **Buyer checkout**: verified business name, item description, locked Naira total, funded Kova Wallet checkout and a guest bank/card tab.
- **Signed receipts**: canonical JSON payload, ML-DSA-65 signature, verification QR, shareable link and JSON export.
- **Public verifier**: receipt ID lookup, optional camera QR scan, green verified state, red tampered state and a tamper-test toggle.
- **Withdrawals**: Nigerian bank selection, 10-digit NUBAN resolution, atomic balance debit and payout history.
- **WhatsApp**: account linking, invoice creation from chat, business rename, balance lookup and settled-receipt delivery to merchants, linked payers and guest payer phone numbers, plus a local simulator that calls the same service layer.

## Zura Hack Snapshot

| Item | Detail |
| --- | --- |
| Event | Zura Hack: Beta Edition |
| Dates | 7–20 December 2026 |
| Deadline | 20 December 2026, 23:59 WAT |
| Track | Fintech & payments |
| Judging | Impact 25% · Execution 25% · Design 25% · Pitch 25% |
| Deliverables | Public repository, write-up, and a public X demo video of 2 minutes or less with `#zurahack` and `@zura_hack` |
| Repository | <https://github.com/eminentcodes/kova> |

## How A Sale Moves

1. **Create the request.** The merchant opens `/dashboard`, enters an item and Naira amount, and creates an invoice. Kova returns a payment link and QR code. A linked merchant can also send `Invoice 25000 Senator Native Wear` on WhatsApp.
2. **Open checkout.** The buyer or proxy payer opens `/pay/INV-XXXX`. They see the business name, item and locked total before choosing a rail.
3. **Settle the payment.** The funded Kova Wallet rail debits the buyer, credits the merchant, marks the invoice settled and writes the receipt inside one SQLite transaction. The guest rail uses a labelled sandbox confirmation, or Paystack hosted checkout when server keys are configured.
4. **Issue the receipt.** Kova serialises the receipt payload in sorted-key JSON, signs the UTF-8 bytes with ML-DSA-65 and stores the Base64 signature.
5. **Verify at the door.** Staff open `/verify`, scan the QR or enter the receipt ID. Kova checks the signature and cross-checks the signed fields against the settled invoice. The tamper test edits an amount in memory and shows the signature fail.

## Demo Accounts

The login page creates both judge accounts on first use. The same accounts are available through `POST /api/auth/demo`.

| Role | Name | Phone | PIN | Opening balance |
| --- | --- | --- | --- | --- |
| Merchant | Adeola Adebayo · Adeola Tailoring Studio | `0803 000 0001` (`+2348030000001`) | `1234` | ₦45,000.00 |
| Buyer | Chidi Okafor | `0803 000 0002` (`+2348030000002`) | `1234` | ₦100,000.00 |

New buyer signups also start with ₦100,000 in demo credit. Demo top-ups add ₦50,000 at a time, up to a ₦500,000 ceiling per call.

## Implemented Routes

| Route | Purpose |
| --- | --- |
| `/` | Public product page with the Kova counter story and links into the app |
| `/login` · `/signup` | Phone + PIN authentication and judge demo sign-in |
| `/dashboard` | Merchant desk or buyer wallet, invoice creation, balance, ledger, WhatsApp status |
| `/dashboard/whatsapp` | WhatsApp linking, quick commands and sandbox chat simulator |
| `/dashboard/withdraw` | Merchant bank resolution, withdrawal form and payout history |
| `/pay/[id]` | Customer checkout with Kova Wallet and Bank transfer / Card tabs |
| `/receipt/[id]` | Signed receipt, verification QR, seal inspector and JSON download |
| `/verify` · `/verify/[receiptId]` | Public receipt verifier, camera QR scan and tamper test |
| `/app` | Redirects to `/dashboard` |

## Two Naira Rails

**Funded Kova Wallet.** A signed-in buyer pays from their Kova Naira balance. `settleInvoice()` runs one `BEGIN IMMEDIATE` transaction: conditional debit, merchant credit, invoice update and receipt insert. Repeated calls return the existing receipt instead of charging twice. Self-payment and insufficient balances are rejected.

**Guest bank transfer / card.** A payer without a Kova account can open the same link. When Paystack credentials are absent, Kova shows a deterministic `Kova Sandbox Bank` account and a clearly labelled **Simulate bank confirmation** button. With Paystack configured, Kova creates an NGN hosted checkout through Paystack and settles only after verifying the transaction through either the signed `charge.success` webhook or the return callback at `POST /api/payments/verify`. Both paths check reference ownership, NGN currency and exact kobo amount. The live integration uses Paystack hosted checkout; it does not claim to create dynamic NUBAN accounts itself.

## ML-DSA-65 Receipts

Kova uses **ML-DSA-65** from NIST FIPS 204 for receipt signatures. It is receipt cryptography, not a token, not a wallet, and not a blockchain layer.

- **Canonical payload**: sorted-key JSON encoded as UTF-8.
- **Signed fields**: `amountKobo`, `invoiceId`, `merchant`, `receiptId`, `status`, `timestamp`.
- **Context**: `kova-receipt-v1`.
- **Key size**: 1,952-byte public key and 4,032-byte secret key.
- **Key storage**: `PQC_PUBLIC_KEY_BASE64` and `PQC_SECRET_KEY_BASE64` take precedence; otherwise one keypair is generated once and stored in the SQLite `meta` table for zero-setup demos.
- **Key discovery**: `GET /api/pqc` and `GET /.well-known/kova-pqc.json` publish the active public key and metadata.
- **Verification**: Kova recomputes the canonical payload, verifies the signature and checks every field against the stored invoice and receipt. Editing an amount, merchant, timestamp or status invalidates the receipt.

The verifier's **Test tamper detection** control sends an altered amount against the stored signature so a judge can watch the check fail. It does not mutate the saved receipt.

## Architecture

![Kova Web2 architecture](docs/architecture.svg)

The product is a single Next.js application with four layers:

- **Pages and route handlers** in `app/` serve the public site, authenticated workspace and JSON API.
- **Shared services** in `lib/services/` own users, invoices, settlement, receipts, payouts and WhatsApp commands.
- **Persistence** is local SQLite through Node 22's built-in `node:sqlite`, with integer kobo balances and an internal `meta` table.
- **Optional adapters** wrap Paystack and Twilio. Without credentials, the app stays in an explicitly labelled sandbox mode.

See [docs/architecture.md](docs/architecture.md) for data flows, schema, failure handling and security boundaries.

## Stack

| Layer | Choice |
| --- | --- |
| Runtime | Node.js 22 (requires `node:sqlite`) |
| Web app | Next.js 15.5, React 19, TypeScript |
| Styling | Existing Kova CSS system with Tailwind/PostCSS tooling |
| Database | SQLite via `node:sqlite`, WAL mode, foreign keys on |
| Receipt crypto | `@noble/post-quantum` 0.7.1, ML-DSA-65 (FIPS 204) |
| Hashing | `@noble/hashes`, Node `crypto` for scrypt PIN hashes, HMAC and signatures |
| QR codes | `qrcode` |
| External rails (optional) | Paystack for NGN checkout, bank resolution and transfers; Twilio for WhatsApp |

## Run Locally

Requirements: Node.js 22.5 or newer, npm and Git.

```powershell
npm ci
npm run seed
npm run dev
```

Open <http://localhost:3000>. Use the login page's judge demo buttons or the accounts above. `npm run seed` creates one settled invoice with a receipt and one pending invoice; it skips seeding when invoices already exist.

Production-style local check:

```powershell
npm test
npm run build
npm start
```

Health check: <http://localhost:3000/api/health>

## Configuration

Copy `.env.example` to `.env.local` only when you need to override defaults. Everything is optional for the local sandbox demo.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Base URL used in payment links, QR codes, receipt links and WhatsApp replies |
| `SESSION_SECRET` | Cookie signing secret; generated into SQLite when omitted |
| `PQC_KEY_ID`, `PQC_PUBLIC_KEY_BASE64`, `PQC_SECRET_KEY_BASE64` | ML-DSA-65 receipt signing keypair |
| `KOVA_DB_PATH` | SQLite file path; defaults to `.data/kova.sqlite`, or `/tmp/kova.sqlite` on Vercel |
| `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_BASE_URL` | Live Paystack checkout, bank resolution and payouts |
| `KOVA_SANDBOX` | Set `1` to keep sandbox bank confirmation available even when Paystack keys exist |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`, `WHATSAPP_BOT_NUMBER` | Twilio WhatsApp webhook and outbound replies |
| `TWILIO_API_BASE_URL` | Optional Twilio API base override for a proxy or local mock server |
| `KOVA_DISABLE_DEMO` | Set `1` to disable judge demo sign-in |
| `KOVA_COOKIE_INSECURE` | Set `1` only for local HTTP testing behind a proxy |

## Current Status And Limits

- **Sandbox by default.** No Paystack or Twilio credentials ship with this repository. The bank-transfer tab, bank account resolver and payout rail run in labelled sandbox mode until an operator supplies real keys.
- **Live adapters are implemented and mock-tested.** `npm test` exercises Paystack bank listing, NUBAN resolution, transaction initialization/verification, payout reconciliation and signed webhooks, plus Twilio signature validation and outbound delivery against a local HTTP mock. Real payment and messaging still require an operator's Paystack and Twilio credentials.
- **Live checkout is Paystack hosted checkout.** The repository does not claim direct NUBAN issuance, card acquiring or USSD aggregation outside Paystack.
- **WhatsApp delivery depends on Twilio.** Without credentials, outbound messages are simulated in server logs and the `/dashboard/whatsapp` simulator exercises the same command service locally.
- **SQLite is a demo store.** Vercel's filesystem is ephemeral and writes SQLite to `/tmp`; use a single persistent Node host for a lasting demo database, or migrate to Postgres before multi-instance production.
- **Receipt scope.** An ML-DSA-65 receipt proves that Kova signed the listed settlement record. It does not prove independent bank finality, and it does not replace Paystack or bank reconciliation.
- **Problem data.** The working notes supplied industry fraud totals from third-party reports, but those figures were not independently verified before this build. The public write-up describes the merchant workflow rather than repeating unverified numbers.

## Documentation

| Document | What it covers |
| --- | --- |
| [JUDGE.md](JUDGE.md) | Fast judge path, demo accounts, what to inspect and how claims map to code |
| [PROOFS.md](PROOFS.md) | Reproducible checks for settlement, signatures, withdrawals and WhatsApp |
| [docs/architecture.md](docs/architecture.md) | System layers, data model, flows, crypto and security boundaries |
| [docs/api.md](docs/api.md) | Route reference, payloads, status codes and webhook verification |
| [docs/operations.md](docs/operations.md) | Environment setup, sandbox/live gateway configuration and deployment notes |
| [docs/submission.md](docs/submission.md) | Hackathon write-up ready for the submission form |
| [docs/walkthrough.md](docs/walkthrough.md) | Step-by-step demo script with exact routes and talking points |
| [projectplan.md](projectplan.md) | Product thesis, scope, build decisions and post-hackathon roadmap |

## Screens

| | |
| --- | --- |
| ![Merchant dashboard](docs/readme/dashboard-desktop.png) | ![Customer checkout](docs/readme/checkout-desktop.png) |
| Merchant dashboard | Customer checkout |
| ![Signed receipt](docs/readme/receipt-desktop.png) | ![Receipt verifier](docs/readme/verify-desktop.png) |
| Signed receipt | Public verifier |

## Credits

- Host Grotesk typeface, licensed under the SIL Open Font License (`public/fonts/HostGrotesk-OFL.txt`).
- Next.js, React, `@noble/post-quantum`, `@noble/hashes` and `qrcode`.
- AI coding assistance was used during the hackathon window for implementation, checks and documentation.

## License

MIT. See [LICENSE](LICENSE).
