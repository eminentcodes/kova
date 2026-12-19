# Kova Architecture

Kova is a single Next.js application backed by a shared Node service layer and a local SQLite database. It runs the whole merchant loop: issue a Naira invoice, accept a wallet or guest payment, sign a receipt with ML-DSA-65, verify the receipt, and withdraw the settled balance to a Nigerian bank.

![Kova Web2 architecture](architecture.svg)

The architecture is deliberately Web2. Receipt signatures use NIST FIPS 204 ML-DSA-65, but there is no blockchain, token, wallet-connection or chain-fee layer.

## Design Principles

1. **One settlement path.** Wallet payments, sandbox bank transfers and live Paystack webhooks all call `settleInvoice()` in `lib/services/settlement.ts`.
2. **Money is integer kobo.** Amounts are parsed from strings and stored as integers. No floating-point arithmetic touches balances.
3. **Atomic ledger writes.** Balance changes, invoice status and receipt creation share one SQLite transaction. A retry cannot double-credit an invoice.
4. **Server-only secrets.** Paystack keys, Twilio auth tokens and the ML-DSA-65 secret key stay in server environment variables or the local SQLite `meta` table. They never enter client bundles.
5. **Sandbox parity.** Without gateway credentials, the app uses clearly labelled sandbox paths that call the same service layer as the live adapters.
6. **No hidden external dependency in the core demo.** The Kova Wallet rail, receipt signing, receipt verification, sandbox bank settlement and sandbox withdrawal all work locally.

## Runtime Layers

### 1. Experience Layer

| Surface | Route | Code |
| --- | --- | --- |
| Public landing page | `/` | `app/page.tsx`, `components/site/*` |
| Sign in / sign up | `/login`, `/signup` | `app/(workspace)/login/page.tsx`, `app/(workspace)/signup/page.tsx`, `components/workspace/Auth.tsx` |
| Merchant and buyer desk | `/dashboard` | `components/workspace/Home.tsx`, `components/workspace/Ledger.tsx` |
| WhatsApp desk | `/dashboard/whatsapp` | `components/workspace/WhatsAppDesk.tsx` |
| Merchant withdrawal | `/dashboard/withdraw` | `components/workspace/Withdraw.tsx` |
| Buyer checkout | `/pay/[id]` | `components/workspace/Pay.tsx` |
| Receipt page | `/receipt/[id]` | `components/workspace/ReceiptView.tsx` |
| Public verifier | `/verify`, `/verify/[receiptId]` | `components/workspace/Verify.tsx` |

The workspace shell in `components/workspace/Shell.tsx` reads the session user on the server, passes the initial user to the client and updates navigation for merchant and buyer roles. Public pages do not require a session.

### 2. HTTP And Application Layer

Route handlers in `app/api/` validate request shapes with `lib/http.ts`, return JSON errors through `lib/errors.ts`, and call shared services. The API is organized as:

- `app/api/auth/*`: signup, login, logout, current user and judge demo sign-in.
- `app/api/invoices/*`: invoice listing, creation, public lookup and wallet payment.
- `app/api/payments/*`: guest checkout initialization and sandbox confirmation.
- `app/api/receipts/*`: receipt lookup and verification, including tamper checks.
- `app/api/payouts/*`: merchant payout listing and withdrawal requests.
- `app/api/banks/*`: Nigerian bank list and NUBAN account resolution.
- `app/api/wallet/topup`: buyer demo wallet top-ups.
- `app/api/whatsapp/*`: WhatsApp link status and local chat simulator.
- `app/api/webhooks/*`: Paystack and Twilio callbacks.
- `app/api/health`, `app/api/pqc`, `app/.well-known/kova-pqc.json`: health and public key discovery.

See [api.md](api.md) for request and response details.

### 3. Shared Service Layer

| Service | File | Responsibility |
| --- | --- | --- |
| Users and auth | `lib/services/users.ts` | Phone normalization, scrypt PIN hashing, signup, login, demo accounts, WhatsApp linking, buyer top-ups |
| Invoices | `lib/services/invoices.ts` | Item and amount validation, invoice IDs, merchant/buyer invoice queries, gateway references |
| Settlement | `lib/services/settlement.ts` | Atomic wallet and bank settlement, receipt issuance, idempotency, self-payment and balance guards |
| Receipts | `lib/services/receipts.ts` | Receipt view, canonical payload checks, ML-DSA-65 verification, tamper test, share text |
| Payouts | `lib/services/payouts.ts` | Balance checks, bank resolution, debit, payout state, Paystack transfer or sandbox payout, failure refunds |
| WhatsApp | `lib/services/whatsapp.ts` | Link code handling, unknown-sender onboarding, `Invoice`, `Business`, `Balance` and `Hi` commands, settlement notifications |

The service layer never depends on React or Next.js request objects. That is why the web pages, API routes, tests and WhatsApp handler all exercise the same business logic.

### 4. Persistence

`lib/db.ts` opens SQLite through Node 22's built-in `node:sqlite` module. The database runs in WAL mode with foreign keys enabled and a five-second busy timeout. In local development the default path is `.data/kova.sqlite`; on Vercel it falls back to `/tmp/kova.sqlite`.

Five tables are created on first connection:

```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  business_name TEXT,
  phone_number TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('MERCHANT', 'BUYER')),
  wallet_balance_kobo INTEGER NOT NULL DEFAULT 0 CHECK (wallet_balance_kobo >= 0),
  pin_hash TEXT NOT NULL DEFAULT '',
  bank_code TEXT,
  bank_name TEXT,
  account_number TEXT,
  account_name TEXT,
  whatsapp_linked INTEGER NOT NULL DEFAULT 0 CHECK (whatsapp_linked IN (0, 1)),
  whatsapp_number TEXT UNIQUE,
  whatsapp_link_code TEXT UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE invoices (
  id TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL REFERENCES users(id),
  item_description TEXT NOT NULL,
  amount_kobo INTEGER NOT NULL CHECK (amount_kobo > 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SETTLED')),
  payment_rail TEXT CHECK (payment_rail IN ('KOVA_WALLET', 'BANK_TRANSFER')),
  gateway_ref TEXT,
  payer_id TEXT REFERENCES users(id),
  payer_name TEXT,
  created_at TEXT NOT NULL,
  settled_at TEXT
);

CREATE TABLE receipts (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL UNIQUE REFERENCES invoices(id),
  canonical_payload TEXT NOT NULL,
  mldsa_signature TEXT NOT NULL,
  key_id TEXT NOT NULL,
  algorithm TEXT NOT NULL DEFAULT 'ML-DSA-65',
  issued_at TEXT NOT NULL
);

CREATE TABLE payouts (
  id TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL REFERENCES users(id),
  amount_kobo INTEGER NOT NULL CHECK (amount_kobo > 0),
  bank_code TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  account_name TEXT NOT NULL,
  transfer_ref TEXT,
  transfer_code TEXT,
  status TEXT NOT NULL DEFAULT 'PROCESSING' CHECK (status IN ('PROCESSING', 'SUCCESS', 'FAILED')),
  failure_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

`meta` stores internal bootstrap values when environment variables are absent: the generated ML-DSA-65 keypair and the fallback session secret. Production deployments should set explicit environment variables instead.

Indexes cover invoice merchant, payer and gateway reference lookups and payout merchant and transfer reference lookups.

## Transaction Flows

### Invoice Creation

```text
Merchant dashboard / WhatsApp
        |
        v
POST /api/invoices  or  handleWhatsAppMessage("Invoice 25000 Item")
        |
        v
createInvoice() -> validate merchant, item and amount bounds
        |
        v
INSERT invoices (status = PENDING) -> return invoice ID
        |
        v
payUrl() + QR / WhatsApp reply
```

Invoice amounts must be between ₦100.00 and ₦10,000,000.00. Item descriptions are collapsed to single spaces and must be 2 to 120 characters.

### Wallet Settlement

```text
Buyer on /pay/[id]
        |
        v
POST /api/invoices/[id]/pay (session required)
        |
        v
settleInvoice(invoiceId, { rail: "KOVA_WALLET", payerId })
  BEGIN IMMEDIATE
    1. Load invoice; return existing receipt if already SETTLED
    2. Reject self-payment
    3. UPDATE buyer balance ... WHERE balance >= amount
    4. UPDATE merchant balance = balance + amount
    5. UPDATE invoice SET status = SETTLED, rail, payer, settled_at
    6. INSERT receipt (canonical payload + ML-DSA-65 signature)
  COMMIT
        |
        v
notifySettledReceipt() -> linked merchant, linked payer and guest payer phone
```

Any failure inside the transaction rolls back the debit, credit, status change and receipt insert together.

### Guest Bank Transfer And Card

When Paystack is not configured:

```text
Buyer opens /pay/[id] -> Bank transfer / Card tab
        |
        v
POST /api/payments/initialize -> { sandbox: true, sandboxAccount }
        |
        v
Buyer clicks "Simulate bank confirmation"
        |
        v
POST /api/payments/sandbox-confirm
        |
        v
confirmBankTransfer() -> settleInvoice({ rail: "BANK_TRANSFER", gatewayRef: "SBX-INV-..." })
```

The sandbox virtual account is deterministic per invoice: `Kova Sandbox Bank`, account number derived from a SHA-256 hash of the invoice ID, and reference `SBX-INV-XXXX`. The UI labels it as sandbox and never implies a real bank debit.

When Paystack is configured:

```text
Buyer clicks "Continue to bank transfer / card"
        |
        v
POST /api/payments/initialize -> Paystack /transaction/initialize (amount, reference, payer phone metadata)
        |
        v
Paystack hosted checkout (card, bank transfer or USSD)
        |
        +-- signed charge.success webhook ------------------------+
        |                                                         |
        +-- return to /pay/[id]?reference=... -> POST /api/payments/verify
                                                                  |
                                                                  v
verify reference ownership -> check NGN currency + exact kobo amount -> confirmBankTransfer()
        |
        v
signed receipt + WhatsApp notifications
```

The webhook validates `x-paystack-signature` before reading the event. The callback route verifies the transaction through Paystack `/transaction/verify/:reference`. Both paths refuse wrong references, non-NGN currency and amount mismatches, settle idempotently through one service and notify once. An optional guest payer phone is stored on the invoice and passed through Paystack metadata so that payer can receive the receipt on WhatsApp.

The live integration uses Paystack hosted checkout. It does not generate dynamic NUBAN accounts directly. `KOVA_SANDBOX=1` can keep the sandbox confirmation route available even when Paystack keys exist.

### Receipt Signing And Verification

The receipt payload is:

```ts
interface ReceiptPayload {
  amountKobo: number;
  invoiceId: string;
  merchant: string;
  receiptId: string;
  status: "SETTLED";
  timestamp: string;
}
```

`canonicalJson()` recursively sorts object keys. The UTF-8 JSON bytes are signed with ML-DSA-65 using the context label `kova-receipt-v1`. The signature is stored as Base64.

Verification in `verifyReceipt()` performs all of these checks:

1. Parse the stored canonical payload.
2. Re-serialise it with `canonicalJson()` and confirm it matches the stored canonical string.
3. Verify the ML-DSA-65 signature against the active public key and the stored canonical bytes.
4. Confirm receipt ID, invoice ID, amount, merchant, status and timestamp match the settled invoice/receipt rows.
5. If the caller supplied `tamperedAmountNaira`, build an edited copy in memory, verify the signature against that edited payload and return an invalid `tampered` result.

The tamper test never writes to the database.

### Withdrawal

```text
Merchant on /dashboard/withdraw
        |
        v
GET /api/banks -> live Paystack NUBAN list (six-hour cache) or built-in fallback
POST /api/banks/resolve -> Paystack /bank/resolve or deterministic sandbox name
        |
        v
POST /api/payouts -> validate merchant, minimum ₦100, available balance
  BEGIN IMMEDIATE
    - conditional debit merchant balance
    - INSERT payout (status = PROCESSING)
  COMMIT
        |
        +-- Paystack absent -> UPDATE payout status = SUCCESS, ref = SBX-WDR-...
        |
        +-- Paystack present -> create recipient -> initiate transfer (KOVA-WDR-<id>-<token>)
                                  |
                                  +-- immediate success/completed -> markPayoutSuccess()
                                  +-- immediate failed/abandoned/reversed -> markPayoutFailed() + refund
                                  +-- pending -> remains PROCESSING
                                        |
                                        +-- webhook success -> markPayoutSuccess()
                                        +-- webhook failed/reversed -> markPayoutFailed() + refund
                                        +-- GET /api/payouts -> verifyTransfer() -> reconcile
```

### WhatsApp Linking And Commands

```text
Signup -> user receives LINK-XXXX + wa.me deep link
        |
        v
User sends LINK-XXXX in WhatsApp
        |
        v
POST /api/webhooks/whatsapp (Twilio) or /api/whatsapp/simulate (local)
        |
        v
handleWhatsAppMessage()
        |
        +-- LINK-XXXX -> linkWhatsAppByCode(); clear code; reply
        +-- Hi from unknown sender -> onboardWhatsAppMerchant(); return login + PIN
        +-- Invoice 25000 Item -> createInvoice(); reply with payment link
        +-- Business New Name -> updateBusinessName()
        +-- Balance -> report current wallet balance
        +-- Hi / help -> role-specific command help
```

Inbound Twilio requests are validated with `X-Twilio-Signature` when Twilio credentials are configured. The signed URL comes from `NEXT_PUBLIC_APP_URL` or forwarded protocol/host headers plus the request path. Without credentials, validation is bypassed for the local sandbox path and outbound messages are logged as simulated.

## Authentication And Sessions

- Accounts use normalized Nigerian mobile numbers (`+234...`) and a 4 to 6 digit PIN.
- PINs are salted and hashed with Node `crypto.scryptSync`; verification uses `timingSafeEqual`.
- Sessions are signed HMAC-SHA256 cookies carrying a user ID and expiry. Cookies are `HttpOnly`, `SameSite=Lax`, path `/`, and `Secure` in production unless `KOVA_COOKIE_INSECURE=1`.
- `SESSION_SECRET` is used when set; otherwise a random secret is stored in `meta` for local demos.
- `requireApiUser()` protects authenticated API routes. Public routes such as invoice lookup, receipt lookup and receipt verification do not expose sender identity or bank credentials.

## Cryptography And Trust Boundaries

ML-DSA-65 is a post-quantum digital signature algorithm standardized in NIST FIPS 204. In Kova it serves one purpose: proving that the holder of the Kova receipt signing key signed the exact canonical receipt payload.

What it proves:

- A receipt ID corresponds to a payload signed by Kova's active public key.
- The signed amount, merchant, item timing, status and IDs have not changed since signature.
- An edited amount or mutated canonical payload fails verification.

What it does not prove:

- It does not prove independent bank finality; it proves Kova's settlement record.
- It does not encrypt the receipt. The payload, merchant, amount and timestamp are public on the verification page.
- It does not protect a stolen secret key. Production deployments should keep `PQC_SECRET_KEY_BASE64` in a secret manager and rotate keys deliberately.

Key rotation caveat: the current verifier uses the active key only. If a new key is generated, receipts signed by the previous key will fail verification unless the old public key is retained by ID. The `key_id` column and public key response already carry a key identifier so multi-key verification can be added without changing the schema.

## External Adapters

### Paystack

`lib/paystack.ts` provides:

- `initializeTransaction()` for NGN hosted checkout.
- `verifyTransaction()` for server-side callback verification.
- `listBanks()` for the live NGN NUBAN bank list.
- `resolveAccountNumber()` for bank account resolution.
- `createTransferRecipient()`, `initiateTransfer()` and `verifyTransfer()` for payouts and reconciliation.
- `verifyWebhookSignature()` using HMAC-SHA512 over the raw request body with constant-time comparison.

Paystack is active when `PAYSTACK_SECRET_KEY` matches `sk_test_...` or `sk_live_...`; `/api/health` reports the resulting `mode`. The webhook handler checks `charge.success`, `transfer.success`, `transfer.failed` and `transfer.reversed`. It verifies signature, currency and amount before settling an invoice. The return-callback route checks reference ownership, NGN currency and exact amount through `verifyTransaction()`.

### Twilio

`lib/twilio.ts` provides:

- `sendWhatsAppMessage()` for outbound replies and receipt notifications.
- `validateTwilioSignature()` using the sorted parameter concatenation and HMAC-SHA1 scheme.
- `twilioWebhookUrl()` for signed URL construction with `NEXT_PUBLIC_APP_URL` or forwarded-header fallback.
- XML response escaping for Twilio webhook replies.

Twilio is active when both `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` are present. `TWILIO_API_BASE_URL` can override the API base for a proxy or local mock. Outbound notifications go to the linked merchant, a linked Kova payer and any guest payer phone supplied at checkout. Provider failures are logged and returned in the notification result without rolling back settlement.

## Deployment Shape

The repository runs as one Node.js process (or one Next.js server):

```text
Browser / Twilio / Paystack
            |
            v
      Next.js server
      (pages + API)
            |
            v
   SQLite file + gateway calls
```

Local development uses `.data/kova.sqlite`. On Vercel, the database path defaults to `/tmp/kova.sqlite`. That path is ephemeral and not shared across instances, so Vercel is suitable only for a single-instance hackathon demonstration. A durable public demo should run on a Node host with a mounted disk, or move persistence to a managed Postgres database before horizontal scaling.

## Failure Handling

| Failure | Behavior |
| --- | --- |
| Buyer balance too low | `insufficient_funds`; transaction rolls back; checkout offers demo top-up or bank tab |
| Buyer tries to pay own invoice | `self_payment`; no balance change |
| Duplicate wallet pay | Returns existing receipt with `alreadySettled: true` |
| Duplicate Paystack webhook | `settleInvoice()` sees `SETTLED` and returns existing receipt |
| Duplicate Paystack callback or webhook | Returns the existing receipt without resending WhatsApp notifications |
| Paystack amount or currency mismatch | Webhook ignores the event and logs it; callback returns `409` (`amount_mismatch` or `currency_mismatch`) |
| Paystack reference belongs to another invoice | Callback returns `409 reference_mismatch` |
| Paystack init failure | HTTP 502 with the gateway message; invoice remains pending |
| Paystack verify failure | HTTP 502 `paystack_verify_failed`; invoice remains pending |
| Payout transfer failure | Payout marked `FAILED`, merchant balance restored immediately or after webhook/status reconciliation |
| Twilio delivery failure | Settlement remains committed; notification result records the provider error |
| Invalid Twilio signature | HTTP 403 XML response |
| Invalid Paystack signature | HTTP 401 JSON response |
| Missing receipt key env in local demo | Keypair generated once and stored in `meta` |
| SQLite write contention | WAL mode plus `busy_timeout = 5000`; transaction errors roll back cleanly |

## Current Limits

- SQLite is single-node storage, not a distributed database.
- Live bank, card and USSD behavior depends on the operator's Paystack account and webhook setup.
- Live WhatsApp delivery depends on Twilio sandbox or production credentials.
- The verifier trusts Kova's active receipt key and Kova's own database record.
- Receipts are not encrypted or privacy-minimized beyond showing public transaction fields.
- There are no staff sub-accounts, partial payments, refunds, multi-item carts or reconciliation jobs yet.

These limits are intentional for the hackathon build. The service boundaries make them replaceable without rewriting the UI.
