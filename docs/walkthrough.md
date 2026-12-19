# Demo Walkthrough

This walkthrough follows one Naira sale from a merchant quote to a verified receipt, then shows WhatsApp invoicing and a bank withdrawal. It takes about four minutes when done live and maps directly to a two-minute video cut.

## Before You Start

```powershell
npm ci
npm run seed
npm run dev
```

Open <http://localhost:3000>. Confirm `/api/health` returns `ok: true`. The default build runs in sandbox mode unless you supplied live Paystack and Twilio keys.

Demo accounts:

| Role | Phone | PIN | Starting balance |
| --- | --- | --- | --- |
| Merchant: Adeola Tailoring Studio | `0803 000 0001` | `1234` | ₦45,000.00 |
| Buyer: Chidi Okafor | `0803 000 0002` | `1234` | ₦100,000.00 |

`npm run seed` also creates one settled receipt and one pending invoice. If you want a clean run, delete `.data/kova.sqlite*` while the server is stopped, then run `npm run seed` again.

## Step 1: Show The Public Counter Story

Open <http://localhost:3000>.

Point out:

- The hero says **Naira on the bill. Proof in your hand.**
- The page explains link, QR and WhatsApp invoicing.
- The settlement record specimen shows a ₦25,000 tailoring order signed with ML-DSA-65.
- **Start a sale** opens the sign-in page.

Talking point: "Kova keeps the merchant's counter in Naira and makes the receipt the thing staff check before handing over goods."

## Step 2: Sign In As The Merchant

Open <http://localhost:3000/login> and click **Demo merchant**. You can also type `0803 000 0001` and PIN `1234`.

You land on `/dashboard` with:

- the merchant balance card;
- **Create a payment request**;
- links for WhatsApp, withdrawal, receipt verification and recent receipts;
- the recent invoice ledger.

Talking point: "This is the merchant's own desk. No browser wallet, no network switch, no chain balance."

## Step 3: Create A Naira Invoice

On `/dashboard`, enter:

- Item description: `Senator Native Wear`
- Amount in Naira: `25000`

Click **Create payment request**.

Kova returns:

- a new invoice ID such as `INV-8492`;
- a payment link;
- a scannable QR code;
- buttons to copy or share the link and open the checkout.

Talking point: "The merchant locks the Naira total and gets one link or QR that is safe to send to a customer or a proxy payer. Nobody has to copy a 10-digit account number."

## Step 4: Pay As The Buyer Or Proxy Payer

Copy the payment link, or click **Open checkout**. The route is `/pay/INV-XXXX`.

The checkout screen shows:

- verified business name: **Adeola Tailoring Studio**;
- item: **Senator Native Wear**;
- locked total: **₦25,000.00**;
- tabs for **Kova Wallet** and **Bank transfer / Card**.

### Kova Wallet Path

Open the link in another browser or private window. If you are not signed in, open `/login` and click **Demo buyer** (`0803 000 0002`, PIN `1234`). Then return to the checkout link.

On the **Kova Wallet** tab:

1. Confirm the buyer balance is ₦100,000.00.
2. Click **Pay ₦25,000.00 now**.
3. Kova debits the buyer, credits the merchant and issues a signed receipt.
4. Click **Open receipt**.

Talking point: "The buyer and merchant balances move in one SQLite transaction. A duplicate click returns the same receipt instead of charging twice."

### Guest Bank Transfer / Card Path

From a signed-out or non-buyer window, open the **Bank transfer / Card** tab.

In the default sandbox build:

1. Optionally enter a name on the receipt, such as `Parent paying from work`.
2. Click **Continue to bank transfer / card**.
3. Kova shows a clearly labelled `Kova Sandbox Bank` account and reference `SBX-INV-XXXX`.
4. Click **Simulate bank confirmation**.
5. Kova settles the invoice through the same settlement service and opens the receipt.

If Paystack keys are configured, step 3 opens Paystack hosted checkout instead. Complete the Paystack test payment and return to the payment link; either the signed webhook or the return callback verifies reference, currency and amount before settling. You can also add an optional WhatsApp number so the guest payer receives the signed receipt.

Talking point: "The guest rail handles a parent or assistant who has no Kova account. In sandbox mode the screen says so; with Paystack the same tab uses hosted checkout."

## Step 5: Inspect The Receipt

The receipt route is `/receipt/RCP-XXXX`.

Show:

- the green settled status;
- merchant, item, buyer, payment rail and timestamp;
- signature preview and `ML-DSA-65` label;
- the verification QR code;
- **Open verifier**, **Copy receipt ID** and **Save signed JSON**;
- **Inspect seal** for the full canonical payload and Base64 signature.

Talking point: "The receipt is not an image. It is a canonical JSON payload signed by Kova's ML-DSA-65 key. The signature changes if any signed field changes."

## Step 6: Verify At The Door And Run The Tamper Test

From the receipt, click **Open verifier**, or open `/verify` and enter the receipt ID.

The verifier shows:

- **VERIFIED & SETTLED** in a green result card;
- merchant, item, amount, payment rail, payer, timestamp, receipt ID, algorithm, key ID and signature preview;
- buttons for **Test tamper detection** and **Open receipt**.

Click **Test tamper detection**.

Kova checks an edited copy of the amount in memory without changing the stored receipt. The page shows **TAMPERED RECEIPT** and explains that the ML-DSA-65 signature does not match the edited payload.

Click **Verify original receipt** to return to **VERIFIED & SETTLED**.

Talking point: "A screenshot can be edited. An ML-DSA-65 receipt cannot be edited without breaking the signature. Staff get one clear answer at the counter."

If the browser supports `BarcodeDetector` and camera access, you can also click **Scan QR with camera** on `/verify` and point it at the receipt QR code. Otherwise, paste the verification link or type the receipt ID.

## Step 7: Create An Invoice From WhatsApp

Return to the merchant dashboard and open `/dashboard/whatsapp`.

The page shows:

- connection state;
- the merchant's `LINK-XXXX` code and **Open WhatsApp** deep link when not linked;
- a chat simulator;
- the command list.

In the simulator, send:

```text
Invoice 18000 Ankara Two-Piece
```

The bot replies with:

- business name;
- item and amount;
- invoice reference;
- payment link with an **Open payment link** action.

Other commands:

| Command | Result |
| --- | --- |
| `Balance` | Reports the Kova Wallet balance |
| `Business Adeola Bespoke` | Renames the merchant business |
| `Hi` | Shows the command help |
| `LINK-XXXX` | Links the WhatsApp number to the account |

Talking point: "WhatsApp calls the same `createInvoice()` service as the dashboard. A linked merchant can create a payment request from chat without opening the dashboard."

With Twilio configured, the real webhook at `/api/webhooks/whatsapp` receives these commands and settlement notifications. In the Twilio Sandbox, join from the phone first with `join <sandbox-code>`. Without Twilio, the simulator runs the same handler locally and outbound messages are logged as simulated.

## Step 8: Withdraw The Settled Balance

Return to `/dashboard`. The merchant balance should now include the settled ₦25,000 invoice.

Click **Withdraw**, or open `/dashboard/withdraw`.

1. Select a Nigerian bank, such as **GTBank**.
2. Enter any 10-digit test NUBAN, such as `0123456789`.
3. Click **Resolve account**. In sandbox mode, Kova displays a deterministic account name and marks it as sandbox.
4. Enter `5000` or click the ₦5,000 preset.
5. Click **Withdraw to bank**.

In sandbox mode, Kova debits the balance, records a `SUCCESS` payout with a `SBX-WDR-...` reference and updates payout history. With Paystack configured, Kova creates a recipient and starts a real transfer with a unique `KOVA-WDR-...` reference. The payout stays `PROCESSING` until the webhook or the payout screen's verified status check reconciles it.

Talking point: "The merchant can move the settled Naira balance out. The debit and payout record are written in one transaction, and a failed transfer restores the balance."

## Two-Minute Video Cut

| Time | Shot | Narration |
| --- | --- | --- |
| 0:00–0:15 | Landing hero and settlement specimen | "Nigerian merchants still confirm transfers by trusting a customer's phone screen. Kova fixes that with one Naira request and one signed receipt." |
| 0:15–0:35 | Merchant creates `Senator Native Wear`, ₦25,000 | "Adeola creates a Naira invoice and gets a payment link and QR code." |
| 0:35–0:55 | Buyer opens checkout and pays with Kova Wallet | "A proxy payer opens the same link, checks the business and amount, and pays from a Kova Wallet balance." |
| 0:55–1:15 | Receipt page and seal inspector | "Kova settles the ledger atomically, then signs a canonical receipt with ML-DSA-65." |
| 1:15–1:35 | Verifier: green result, tamper test, red result, restore | "Staff scan the receipt and get VERIFIED & SETTLED. Edit the amount and the signature fails." |
| 1:35–1:50 | WhatsApp simulator creating an invoice | "A merchant can also type an invoice command in WhatsApp and call the same service." |
| 1:50–2:00 | Withdraw screen and payout history | "The merchant resolves a NUBAN and withdraws the settled balance to a Nigerian bank." |

End card: repository URL, `#zurahack`, `@zura_hack`.

## Common Demo Issues

- **Port already in use**: stop the other Next.js process or run on another port and set `NEXT_PUBLIC_APP_URL` to match.
- **Demo account missing**: sign in through `/login` demo buttons or run `npm run seed`.
- **No clickable Open WhatsApp with real Twilio**: that is expected when Twilio credentials are absent; use the simulator.
- **Bank tab shows sandbox account**: that is the intended default when `PAYSTACK_SECRET_KEY` is absent.
- **Receipt shows not found after resetting SQLite**: old receipt IDs no longer exist after the database is deleted. Create a fresh invoice and receipt.
