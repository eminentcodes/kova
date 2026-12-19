# Operations Guide

Kova runs as one Node.js application. The default setup needs no external accounts: SQLite stores the ledger and signing keys, and the bank and WhatsApp rails stay in labelled sandbox mode.

## Requirements

- Node.js 22.5 or newer. Kova uses the built-in `node:sqlite` module; Node 22.22.2 was used for the recorded build.
- npm 10 or newer.
- A writable folder for `.data/kova.sqlite` unless `KOVA_DB_PATH` points somewhere else.
- Paystack and Twilio accounts only when enabling live external rails.

## Local Setup

```powershell
npm ci
Copy-Item .env.example .env.local
npm run seed
npm run dev
```

Open <http://localhost:3000>. `.env.local` is optional when defaults are acceptable. `npm run seed` creates the judge accounts, one settled invoice with a signed receipt and one pending invoice. It does not duplicate data when invoices already exist.

Production-style local run:

```powershell
npm test
npm run build
npm start
```

Check <http://localhost:3000/api/health>. During local sandbox work it should report `ok: true`, `paystack.configured: false`, `paystack.mode: null` and `whatsapp.configured: false` unless keys are supplied.

## Environment Variables

Copy `.env.example` to `.env.local`. Never commit `.env.local` or raw secret values.

| Variable | Required | Default / behavior |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Recommended | `http://localhost:3000`, or `https://$VERCEL_URL` on Vercel. Used in payment links, QR codes, receipt links, WhatsApp replies and Twilio signature URLs. |
| `SESSION_SECRET` | Production | Minimum 16 characters. If absent, a random secret is generated into SQLite `meta`. |
| `PQC_KEY_ID` | No | Key label returned by `/api/pqc`; defaults to `kova-2026-12`. |
| `PQC_PUBLIC_KEY_BASE64` | Pair | Base64 ML-DSA-65 public key, exactly 1,952 bytes after decoding. |
| `PQC_SECRET_KEY_BASE64` | Pair | Base64 ML-DSA-65 secret key, exactly 4,032 bytes after decoding. Set both PQC key variables or neither. |
| `KOVA_DB_PATH` | No | SQLite file path. Defaults to `.data/kova.sqlite`; `/tmp/kova.sqlite` when `VERCEL` is set; accepts `:memory:` for tests. |
| `PAYSTACK_SECRET_KEY` | Live rail | Must start with `sk_test_` or `sk_live_` for Paystack to activate. |
| `PAYSTACK_PUBLIC_KEY` | No | Reserved for browser-side Paystack use. The current server integration does not require it. |
| `PAYSTACK_BASE_URL` | No | Defaults to `https://api.paystack.co`. |
| `KOVA_SANDBOX` | No | Set `1` to keep `/api/payments/sandbox-confirm` available even when Paystack keys exist. |
| `TWILIO_ACCOUNT_SID` | Live WhatsApp | Twilio account SID. |
| `TWILIO_AUTH_TOKEN` | Live WhatsApp | Twilio auth token. Twilio activates when both SID and token are present. |
| `TWILIO_WHATSAPP_FROM` | No | Defaults to `whatsapp:+14155238886`. |
| `TWILIO_API_BASE_URL` | No | Defaults to `https://api.twilio.com`. Useful behind a proxy or when testing against a local mock server. |
| `WHATSAPP_BOT_NUMBER` | No | Digits used in `https://wa.me/<number>` deep links; defaults to `14155238886`. |
| `KOVA_DISABLE_DEMO` | No | Set `1` to disable the judge demo sign-in endpoint and buttons. |
| `KOVA_COOKIE_INSECURE` | No | Set `1` only when testing production builds over plain HTTP behind a proxy. |
| `KOVA_QUIET` | No | Set `1` to silence simulated WhatsApp log lines during tests or scripts. |

## Receipt Signing Keys

Generate key material:

```powershell
npm run keys
```

The script prints `PQC_KEY_ID`, `PQC_PUBLIC_KEY_BASE64` and `PQC_SECRET_KEY_BASE64` lines. Add them to `.env.local` and to the deployment secret store.

If neither key variable is set, `ensurePqcKeys()` generates a keypair once and stores it in the SQLite `meta` table. That makes the local demo zero-config, but the keys live in the database file. For a hosted deployment, set the environment variables explicitly and keep the secret key out of client bundles, logs and Git.

Key rotation warning: verification currently uses the active key only. If you generate a new keypair, older receipts fail verification. Keep the old public key and add key-ID selection before rotating a production key.

Public key endpoints:

- `GET /api/pqc`
- `GET /.well-known/kova-pqc.json`

## Demo Data And Reset

Create or inspect demo data:

```powershell
npm run seed
```

The seed script prints the database path, demo balances, receipt ID and receipt/verification URLs. It creates these accounts on first use:

| Role | Phone | PIN | Starting balance |
| --- | --- | --- | --- |
| Merchant | `0803 000 0001` | `1234` | ₦45,000.00 |
| Buyer | `0803 000 0002` | `1234` | ₦100,000.00 |

Reset a local demo without touching Git or environment files: stop the server, then remove the SQLite files and run the seed again.

```powershell
Remove-Item -LiteralPath .data\kova.sqlite -ErrorAction SilentlyContinue
Remove-Item -LiteralPath .data\kova.sqlite-wal -ErrorAction SilentlyContinue
Remove-Item -LiteralPath .data\kova.sqlite-shm -ErrorAction SilentlyContinue
npm run seed
```

For an in-memory database in automated work, set `KOVA_DB_PATH=:memory:`. Data disappears when the process exits.

## Paystack Sandbox And Live Mode

### Default Sandbox Rail

With no `PAYSTACK_SECRET_KEY`:

- `/pay/[id]` shows a deterministic `Kova Sandbox Bank` account for the invoice.
- **Simulate bank confirmation** calls `/api/payments/sandbox-confirm`, which invokes the real `confirmBankTransfer()` service and issues a signed receipt.
- `/api/banks/resolve` returns a deterministic account holder name with `sandbox: true`.
- `POST /api/payouts` debits the merchant, records a payout and marks it `SUCCESS` with a `SBX-WDR-...` reference.
- `/api/payments/initialize` returns `sandbox: true` and explains that no live keys are configured.

The sandbox rail is intentionally labelled in the UI and API. Do not present it as a real bank debit.

### Live Paystack Mode

1. Create a Paystack account and obtain a test or live secret key.
2. Set `PAYSTACK_SECRET_KEY`, `PAYSTACK_BASE_URL` if needed and `NEXT_PUBLIC_APP_URL` in the server environment.
3. Leave `KOVA_SANDBOX` unset or set it to `0` to disable sandbox confirmation in production.
4. Configure the Paystack webhook URL:

   ```text
   https://<your-domain>/api/webhooks/paystack
   ```

5. Subscribe to at least `charge.success`, `transfer.success`, `transfer.failed` and `transfer.reversed`.
6. Confirm `/api/health` reports `paystack.configured: true` and `paystack.mode: "test"` or `"live"`.

Live behavior:

- Guest checkout calls Paystack `POST /transaction/initialize` with the amount in kobo, a reference like `KOVA-INV-8492-AB12` and a callback URL back to `/pay/<invoiceId>`.
- `GET /api/banks` reads Paystack's NUBAN bank list (`/bank?currency=NGN&type=nuban`), caches it for six hours and falls back to the built-in Nigerian bank list if Paystack is unavailable.
- The buyer completes Paystack hosted checkout for bank transfer, card or USSD.
- Settlement can arrive through Paystack's signed `charge.success` webhook or through the browser return callback at `POST /api/payments/verify`. Both paths validate the reference, NGN currency and exact kobo amount before settling idempotently and issuing one signed receipt.
- An optional payer WhatsApp number supplied at checkout is stored on the invoice and included in Paystack metadata so the guest payer receives the signed receipt notification as well as the merchant.
- Withdrawals resolve the NUBAN, create a transfer recipient and initiate a transfer from the Paystack balance with a unique `KOVA-WDR-<payoutId>-<token>` reference.
- If a transfer fails immediately or through a webhook, Kova marks the payout `FAILED` and restores the merchant balance. Immediate success or completed states are recorded as `SUCCESS`.
- A pending transfer stays `PROCESSING`. `GET /api/payouts` verifies pending transfers against Paystack `/transfer/verify/:reference` and reconciles the status, while the withdrawal screen polls while any payout is still processing.

Paystack requires a funded balance or enabled test transfers for payouts. A successful API call that returns `pending` leaves the payout in `PROCESSING` until a webhook or verified status check confirms the result. The repository does not silently treat `pending` as `SUCCESS`.

## Twilio WhatsApp Setup

### Default Sandbox Simulator

Without Twilio credentials:

- `/dashboard/whatsapp` shows the `LINK-XXXX` linking code and a `wa.me` deep link.
- The in-page chat simulator sends commands through `/api/whatsapp/simulate`, which calls the same `handleWhatsAppMessage()` service as the real webhook.
- Receipt notifications are logged as simulated messages instead of sent.
- `/api/webhooks/whatsapp` validates XML responses but skips request signature enforcement because no Twilio token is configured.

### Live Twilio Mode

1. Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM` and `WHATSAPP_BOT_NUMBER`. Set `TWILIO_API_BASE_URL` only when using a proxy or local mock server.
2. Set `NEXT_PUBLIC_APP_URL` to the public HTTPS origin. Twilio signature validation uses `<NEXT_PUBLIC_APP_URL>/api/webhooks/whatsapp`; if `NEXT_PUBLIC_APP_URL` is absent, Kova falls back to forwarded protocol and host headers.
3. In Twilio, point the WhatsApp inbound webhook to:

   ```text
   https://<your-domain>/api/webhooks/whatsapp
   ```

   Use HTTP `POST`.
4. When using the Twilio WhatsApp Sandbox, first send `join <sandbox-code>` from the phone to the sandbox number. Then send `Hi`, `LINK-XXXX`, `Invoice 25000 Senator Native Wear`, `Business New Name` or `Balance` from a Nigerian WhatsApp number.

When Twilio is configured, Kova verifies `X-Twilio-Signature` against the request URL and sorted form parameters. Invalid signatures return HTTP 403 XML. Settlement notifications go to the linked merchant WhatsApp number, a linked signed-in payer, and any guest payer phone supplied during checkout. Delivery failures are logged with the provider error and do not roll back an already-settled payment.

## Vercel Deployment

The repository includes `vercel.json`:

```json
{
  "framework": "nextjs",
  "installCommand": "npm --prefix . ci",
  "buildCommand": "npm --prefix . run build"
}
```

Import `eminentcodes/kova` into Vercel, keep the project root at `.`, and set the Node.js version to 22.x. Add environment variables in Project Settings. Do not upload `.env.local` from a local machine.

Important storage limit: on Vercel, `resolveDbPath()` uses `/tmp/kova.sqlite`. That file is local to one serverless instance and can disappear on cold starts. It is acceptable for a short single-instance demo, not for durable multi-instance payments. Use one persistent Node host with a mounted volume for a stable demo database, or migrate to a shared Postgres service before horizontal production use.

## Hosting On A Persistent Node Server

A simple single-node deployment works well for the hackathon:

1. Install Node 22.5 or newer.
2. Clone the repository and run `npm ci`.
3. Put `.env.local` or process environment variables on the server.
4. Set `KOVA_DB_PATH` to a path on a persistent disk.
5. Run `npm run build` and start with `npm start` under a process manager.
6. Terminate TLS at the reverse proxy and set `NEXT_PUBLIC_APP_URL` to the public HTTPS URL.
7. Back up the SQLite file by stopping writes or copying `.data/kova.sqlite` with its WAL files while the server is stopped.

## Logs And Health Checks

Useful log prefixes:

- `[kova]` for server errors.
- `[kova:whatsapp]` for simulated or failed WhatsApp messages and receipt notifications.
- `[kova:paystack]` for unknown invoice or amount mismatch warnings.

Health endpoint: `GET /api/health` returns HTTP `200` when SQLite and the receipt key are available. A `503` means key initialization or database access failed.

## Security Checklist

- Keep `PQC_SECRET_KEY_BASE64`, `SESSION_SECRET`, `PAYSTACK_SECRET_KEY` and `TWILIO_AUTH_TOKEN` server-side only.
- Keep `.env.local`, `.data/`, SQLite files, `.cache/` and demo recordings out of Git.
- Use HTTPS in production so session cookies are marked `Secure`.
- Set `KOVA_DISABLE_DEMO=1` on a public production deployment that should not create judge accounts.
- Verify Paystack webhook signatures and Twilio signatures before trusting request bodies.
- Treat receipt verification as proof of Kova's signed settlement record, not independent bank finality.
- Do not rotate receipt signing keys without retaining old public keys for historical verification.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| `Kova requires Node.js 22.5 or newer` | Upgrade Node and confirm `node -v` |
| `SQLITE_BUSY` or database lock | Ensure only one process writes the same file; check WAL files and `busy_timeout` |
| Demo accounts missing | Run `npm run seed` or sign in with the judge demo buttons on `/login` |
| Paystack tab shows sandbox account | `PAYSTACK_SECRET_KEY` is absent or does not start with `sk_test_` / `sk_live_`; check `paystack.mode` on `/api/health` |
| Sandbox confirmation returns 403 | Paystack is configured and `KOVA_SANDBOX` is not `1` |
| Paystack webhook returns 401 | Signature header missing or does not match raw body with the configured secret |
| Live payout stays `PROCESSING` | Wait for the transfer webhook or refresh `/api/payouts`; Kova verifies pending transfers against Paystack |
| Twilio webhook returns 403 | `NEXT_PUBLIC_APP_URL` (or forwarded protocol/host headers) does not match the public webhook URL used by Twilio |
| Twilio accepts no inbound commands | Join the Twilio Sandbox from the sending phone before sending Kova commands |
| Receipt verification fails after a key change | The active public key no longer matches the signing key used for that receipt |
| Health endpoint returns 503 | Inspect server logs for invalid key lengths or SQLite path errors |
