# API Reference

All API routes set `runtime = "nodejs"` and `dynamic = "force-dynamic"`. JSON requests use `Content-Type: application/json`. Authenticated routes read the `kova_session` HttpOnly cookie set by signup, login or demo sign-in.

Errors use a consistent shape:

```json
{
  "error": "Human-readable message",
  "code": "machine_readable_code"
}
```

Common status codes are `400` for validation, `401` for a missing or invalid session, `403` for a role restriction, `404` for a missing record, `409` for conflicts and `500` or `502` for server or gateway failures.

## Health And Public Key

### `GET /api/health`

No auth. Returns whether the database and optional adapters are ready.

```json
{
  "ok": true,
  "service": "kova",
  "version": "2.0.0",
  "database": "sqlite",
  "pqc": { "algorithm": "ML-DSA-65", "keyId": "kova-2026-12", "spec": "NIST FIPS 204" },
  "paystack": { "configured": false, "mode": null },
  "whatsapp": { "configured": false },
  "time": "2026-12-18T10:00:00.000Z"
}
```

Returns `503` with `ok: false` if receipt key initialization or database access fails.

`paystack.mode` is `"test"`, `"live"` or `null` depending on the configured secret key prefix.

### `GET /api/pqc`

### `GET /.well-known/kova-pqc.json`

Both routes return the same public verification metadata:

```json
{
  "algorithm": "ML-DSA-65",
  "spec": "NIST FIPS 204",
  "keyId": "kova-2026-12",
  "publicKey": "<base64 1952-byte public key>",
  "publicKeyEncoding": "base64",
  "context": "kova-receipt-v1",
  "canonicalization": "sorted-key JSON (UTF-8)"
}
```

The responses allow short public caching.

## Authentication

### `POST /api/auth/signup`

Creates a merchant or buyer account, sets the session cookie and returns the WhatsApp linking code. Buyers start with ₦100,000 in demo credit. Merchants receive a `LINK-XXXX` code and a pre-filled `wa.me` deep link.

Request:

```json
{
  "fullName": "Adeola Adebayo",
  "businessName": "Adeola Tailoring Studio",
  "phoneNumber": "0803 000 0001",
  "pin": "1234",
  "role": "MERCHANT"
}
```

`businessName` is required for merchants and ignored for buyers. PIN must be 4 to 6 digits. Phone numbers normalize to E.164 (`+234...`).

Response `201`:

```json
{
  "user": { "id": "USR-...", "fullName": "Adeola Adebayo", "businessName": "Adeola Tailoring Studio", "role": "MERCHANT", "walletBalanceKobo": 0, "whatsappLinked": false, "whatsappLinkCode": "LINK-4829" },
  "whatsappLinkCode": "LINK-4829",
  "whatsappDeepLink": "https://wa.me/14155238886?text=LINK-4829"
}
```

Possible codes: `invalid_role`, `invalid_name`, `invalid_pin`, `invalid_phone`, `account_exists`.

### `POST /api/auth/login`

Request: `{ "phoneNumber": "0803 000 0001", "pin": "1234" }`

Response: `{ "user": { ... } }` and sets the session cookie.

Possible codes: `invalid_phone`, `invalid_pin`, `invalid_credentials`.

### `POST /api/auth/demo`

Signs in a deterministic judge account. Disabled when `KOVA_DISABLE_DEMO=1`.

Request: `{ "role": "MERCHANT" }` or `{ "role": "BUYER" }`.

Response: `{ "user": { ... } }` with a session cookie. Existing demo accounts are returned without resetting their balances.

### `POST /api/auth/logout`

Clears the session cookie. Response: `{ "ok": true }`.

### `GET /api/auth/me`

Returns `{ "user": PublicUser | null }` for the current session.

## Invoices

### `GET /api/invoices`

Requires a session. Merchants receive their 50 most recent invoices. Buyers receive the 30 most recent invoices they paid.

```json
{
  "role": "MERCHANT",
  "invoices": [
    {
      "id": "INV-8492",
      "merchantId": "USR-...",
      "merchantName": "Adeola Tailoring Studio",
      "itemDescription": "Senator Native Wear",
      "amountKobo": 2500000,
      "status": "PENDING",
      "paymentRail": null,
      "gatewayRef": null,
      "payerId": null,
      "payerName": null,
      "receiptId": null,
      "createdAt": "2026-12-18T10:00:00.000Z",
      "settledAt": null
    }
  ]
}
```

### `POST /api/invoices`

Requires a merchant session. Creates a pending invoice and returns its payment URL and QR data URL.

Request:

```json
{ "itemDescription": "Senator Native Wear", "amountNaira": "25000" }
```

`amountNaira` accepts a number or a string with optional Naira sign, commas and up to two decimal places. Allowed range: ₦100.00 to ₦10,000,000.00.

Response `201`:

```json
{
  "invoice": { "id": "INV-8492", "amountKobo": 2500000, "status": "PENDING" },
  "payUrl": "http://localhost:3000/pay/INV-8492",
  "qrDataUrl": "data:image/png;base64,..."
}
```

Possible codes: `unauthorized`, `merchant_only`, `invalid_item`, `invalid_amount`.

### `GET /api/invoices/:id`

Public invoice lookup for the checkout page. Accepts an invoice ID or a full payment URL segment. Returns:

```json
{
  "invoice": { "id": "INV-8492", "status": "PENDING", "amountKobo": 2500000 },
  "payUrl": "http://localhost:3000/pay/INV-8492",
  "qrDataUrl": "data:image/png;base64,...",
  "receiptUrl": null,
  "verifyUrl": null,
  "sandbox": true,
  "sandboxAccount": {
    "bankName": "Kova Sandbox Bank",
    "accountNumber": "9021...",
    "accountName": "KOVA SANDBOX / INV-8492",
    "reference": "SBX-INV-8492"
  }
}
```

When settled, `receiptUrl` and `verifyUrl` are populated. `sandboxAccount` is `null` when Paystack is configured.

### `POST /api/invoices/:id/pay`

Requires a signed-in buyer. Settles the invoice from the buyer's Kova Wallet. The operation is atomic and idempotent. Paying your own invoice returns `self_payment`; insufficient funds return `insufficient_funds`.

Response:

```json
{
  "status": "SETTLED",
  "receiptId": "RCP-9921",
  "alreadySettled": false,
  "invoice": { "id": "INV-8492", "status": "SETTLED", "paymentRail": "KOVA_WALLET" },
  "receiptPath": "/receipt/RCP-9921",
  "verifyPath": "/verify/RCP-9921",
  "receiptUrl": "http://localhost:3000/receipt/RCP-9921",
  "verifyUrl": "http://localhost:3000/verify/RCP-9921"
}
```

## Payments

### `POST /api/payments/initialize`

Starts the guest bank/card rail for a pending invoice. Public, because a proxy payer does not need a Kova account.

Request:

```json
{
  "invoiceId": "INV-8492",
  "email": "buyer@example.com",
  "payerName": "Parent paying from work",
  "phoneNumber": "08030000003"
}
```

When Paystack is not configured:

```json
{
  "sandbox": true,
  "invoiceId": "INV-8492",
  "sandboxAccount": {
    "bankName": "Kova Sandbox Bank",
    "accountNumber": "9021...",
    "accountName": "KOVA SANDBOX / INV-8492",
    "reference": "SBX-INV-8492"
  },
  "message": "Sandbox bank rail active. No live Paystack keys are configured."
}
```

When Paystack is configured, Kova calls Paystack transaction initialization with the invoice amount in kobo, stores the gateway reference and returns:

```json
{ "sandbox": false, "authorizationUrl": "https://checkout.paystack.com/...", "reference": "KOVA-INV-8492-..." }
```

`email` is optional and falls back to `payer+inv-8492@kova.demo`. Optional `phoneNumber` (also accepted as `payerPhone`) is normalized to E.164, stored on the invoice, included in Paystack metadata and used for the guest payer's WhatsApp receipt. `payerName` is included in transaction metadata and later in the receipt.

Possible codes: `invoice_not_found`, `invoice_settled`, `paystack_initialize_failed`.

### `POST /api/payments/verify`

Public callback verification used when Paystack redirects the buyer back to `/pay/:invoiceId?reference=...`. It can also be called directly by a client that needs to confirm a transaction.

Request:

```json
{ "invoiceId": "INV-8492", "reference": "KOVA-INV-8492-AB12" }
```

`reference` is optional when the invoice already has a stored Paystack gateway reference. If the invoice is already settled, Kova returns the existing receipt with `alreadySettled: true` without calling Paystack or sending duplicate notifications.

With Paystack configured, Kova calls `GET /transaction/verify/:reference`, checks that the reference belongs to the invoice, requires an NGN currency and exact kobo amount, then settles through `confirmBankTransfer()` and returns:

```json
{
  "status": "SETTLED",
  "alreadySettled": false,
  "sandbox": false,
  "receiptId": "RCP-9921",
  "receiptPath": "/receipt/RCP-9921",
  "verifyPath": "/verify/RCP-9921"
}
```

If Paystack reports a non-success state, the route returns HTTP 200 with `{ "status": "<STATE>", "settled": false, "sandbox": false, "message": "..." }` and leaves the invoice pending.

Possible codes: `invoice_not_found`, `paystack_not_configured` (409), `missing_reference` (400), `paystack_verify_failed` (502), `reference_mismatch` (409), `currency_mismatch` (409), `amount_mismatch` (409).

### `POST /api/payments/sandbox-confirm`

Completes the labelled sandbox bank rail for an invoice. Disabled with `sandbox_disabled` when Paystack is configured and `KOVA_SANDBOX` is not `1`.

Request: `{ "invoiceId": "INV-8492", "payerName": "Bank transfer guest", "phoneNumber": "08030000003" }`

`phoneNumber` is optional and stored on the invoice for receipt notification delivery.

Response:

```json
{
  "status": "SETTLED",
  "alreadySettled": false,
  "sandbox": true,
  "receiptId": "RCP-9921",
  "receiptPath": "/receipt/RCP-9921",
  "verifyPath": "/verify/RCP-9921"
}
```

## Receipts

### `GET /api/receipts/:id`

Public receipt lookup. Returns the receipt, verification URL, receipt URL and a QR code that points to the verifier.

```json
{
  "receipt": {
    "id": "RCP-9921",
    "invoiceId": "INV-8492",
    "merchantId": "USR-...",
    "merchantName": "Adeola Tailoring Studio",
    "itemDescription": "Senator Native Wear",
    "amountKobo": 2500000,
    "paymentRail": "KOVA_WALLET",
    "payerName": "Chidi Okafor",
    "status": "SETTLED",
    "timestamp": "2026-12-18T10:15:00.000Z",
    "algorithm": "ML-DSA-65",
    "keyId": "kova-2026-12",
    "canonicalPayload": "{\"amountKobo\":2500000,...}",
    "signature": "<base64 ML-DSA-65 signature>",
    "signatureTruncated": "shortened-for-display"
  },
  "verifyUrl": "http://localhost:3000/verify/RCP-9921",
  "receiptUrl": "http://localhost:3000/receipt/RCP-9921",
  "qrDataUrl": "data:image/png;base64,..."
}
```

### `POST /api/receipts/verify`

Public receipt verification. Accepts a receipt ID, verification URL or full URL path and returns the verification result.

Request:

```json
{ "receiptId": "RCP-9921" }
```

Optional tamper test:

```json
{ "receiptId": "RCP-9921", "tamperedAmountNaira": "250000" }
```

Valid response:

```json
{
  "verification": {
    "found": true,
    "valid": true,
    "tampered": false,
    "receiptId": "RCP-9921",
    "invoiceId": "INV-8492",
    "merchant": "Adeola Tailoring Studio",
    "itemDescription": "Senator Native Wear",
    "amountKobo": 2500000,
    "paymentRail": "KOVA_WALLET",
    "payerName": "Chidi Okafor",
    "timestamp": "2026-12-18T10:15:00.000Z",
    "algorithm": "ML-DSA-65",
    "keyId": "kova-2026-12",
    "signatureTruncated": "shortened-for-display"
  }
}
```

When `tamperedAmountNaira` differs from the signed amount, the server returns `valid: false`, `tampered: true`, `testMode: true` and a reason explaining that the payload was edited after signing. Unknown IDs return `found: false`, `valid: false` with a lookup reason.

## Banks And Payouts

### `GET /api/banks`

Public list of supported Nigerian NUBAN banks with Paystack-style codes. With Paystack configured, Kova fetches `/bank?currency=NGN&type=nuban`, caches it for six hours and falls back to the built-in list (Access, Ecobank, FCMB, Fidelity, First Bank, GTBank, Kuda, Moniepoint, OPay, PalmPay, Providus, Stanbic IBTC, Sterling, UBA, Union, Unity, Wema and Zenith) if Paystack is unavailable. Response: `{ "banks": [{ "code": "058", "name": "GTBank" }] }`.

### `POST /api/banks/resolve`

Public NUBAN resolution used by the withdrawal form.

Request: `{ "bankCode": "058", "accountNumber": "0123456789" }`

With Paystack configured, Kova calls `/bank/resolve`. Without it, Kova returns a deterministic sandbox account name and sets `sandbox: true`.

Response:

```json
{
  "bankCode": "058",
  "bankName": "GTBank",
  "accountNumber": "0123456789",
  "accountName": "ADEOLA ADEYEMI",
  "sandbox": true
}
```

Possible codes: `invalid_bank`, `invalid_account_number`, `resolution_failed`.

### `GET /api/payouts`

Requires a merchant session. Reconciles up to five pending Paystack transfers against `/transfer/verify/:reference` before returning `{ "payouts": PayoutView[], "sandbox": boolean }` ordered by newest first. Verified successes become `SUCCESS`; verified failures become `FAILED` and restore the merchant balance.

### `POST /api/payouts`

Requires a merchant session. Resolves the account, validates the merchant balance, debits atomically and records a payout.

Request:

```json
{ "amountNaira": "20000", "bankCode": "058", "accountNumber": "0123456789" }
```

Minimum withdrawal is ₦100.00. Response `201`: `{ "payout": PayoutView, "sandbox": boolean }`.

Without Paystack credentials, the payout is marked `SUCCESS` with a `SBX-WDR-...` reference. With Paystack configured, Kova creates a transfer recipient and initiates a transfer with a unique `KOVA-WDR-<payoutId>-<token>` reference. An immediate success or completed state marks the payout `SUCCESS`; an immediate failure, abandonment or reversal marks it `FAILED` and restores the balance. Pending transfers stay `PROCESSING` until a Paystack webhook or verified status check reconciles them.

Possible codes: `unauthorized`, `merchant_only`, `invalid_amount`, `insufficient_funds`, `payout_failed`.

## Wallet

### `POST /api/wallet/topup`

Requires a buyer session. Adds demo credit to the buyer wallet. Request body is optional. `{ "amountNaira": "50000" }` overrides the default ₦50,000. Maximum is ₦500,000 per request.

Response: `{ "user": PublicUser }` with the updated balance.

Possible codes: `buyer_only`, `invalid_amount`, `invalid_topup`.

## WhatsApp

### `GET /api/whatsapp/status`

Requires a session. Returns link state, the current linking code or deep link, the configured bot number and whether Twilio credentials are present.

```json
{
  "role": "MERCHANT",
  "whatsappLinked": false,
  "whatsappNumber": null,
  "whatsappLinkCode": "LINK-4829",
  "whatsappDeepLink": "https://wa.me/14155238886?text=LINK-4829",
  "botNumber": "14155238886",
  "configured": false
}
```

### `POST /api/whatsapp/simulate`

Requires a session. Runs the real WhatsApp command handler locally with the signed-in user's phone number, or an optional `from` override.

Request: `{ "message": "Invoice 25000 Senator Native Wear", "from": "whatsapp:+2348030000001" }`

Response:

```json
{
  "reply": "Kova invoice ready...",
  "action": "invoice_created",
  "linked": true,
  "invoiceId": "INV-8492",
  "invoicePath": "/pay/INV-8492",
  "currentUser": { "id": "USR-...", "role": "MERCHANT" }
}
```

Recognized commands: `LINK-XXXX`, `Invoice <amount> <item>` (also `Bill`), `Business <new name>`, `Balance` and `Hi`/`Hello`/`Start`/`Help`. Unknown numbers that send a greeting get a merchant profile on the live WhatsApp path.

### `POST /api/webhooks/whatsapp`

Twilio form-urlencoded webhook. Reads `From`, `Body` and optional `ProfileName`, validates `X-Twilio-Signature` when Twilio is configured, and returns TwiML XML with the reply. The signed URL is built from `NEXT_PUBLIC_APP_URL` when set, otherwise from forwarded protocol/host headers and the request path/query.

When Twilio credentials are absent, signature validation is skipped so the local sandbox webhook can be tested. Invalid signatures return HTTP 403 XML; malformed requests return HTTP 400 XML.

## Webhooks

### `POST /api/webhooks/paystack`

Raw JSON webhook. Requires `x-paystack-signature`, verified as HMAC-SHA512 over the raw body using `PAYSTACK_SECRET_KEY`.

Handled events:

| Event | Action |
| --- | --- |
| `charge.success` | Finds invoice by metadata or reference, checks status is `success`, rejects non-NGN currency, verifies amount equals invoice amount, passes optional payer phone from metadata to `confirmBankTransfer()`, issues receipt and sends one WhatsApp notification |
| `transfer.success` | Marks payout `SUCCESS` |
| `transfer.failed` / `transfer.reversed` | Marks payout `FAILED` and restores merchant balance |

Invalid signatures return `401`; invalid JSON returns `400`. Unknown events, unsupported currencies and amount mismatches return `{ "ok": true, "ignored": true }` with a server log. Repeated events for an already-settled invoice return the existing receipt and do not resend receipt notifications.

## Storage And Runtime Notes

Amounts in API responses use integer kobo fields (`amountKobo`, `walletBalanceKobo`). Client forms send Naira strings or numbers (`amountNaira`) and the server converts them. The SQLite database path comes from `KOVA_DB_PATH`; see [operations.md](operations.md) for deployment details.
