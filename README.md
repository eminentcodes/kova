<div align="center">

<img src="public/kova-mark.svg" alt="Kova mark" width="72" height="72">

# Kova

**Show a QR code at the counter, or send the same bill by link.**

[Run locally](#run-locally) · [Walk through a sale](docs/walkthrough.md) · [Verify a payment](#verify-a-payment)

</div>

A shop enters a price in naira. The QR code it shows in person and the link it sends to a customer open the same bill. On QDay Aevum testnet, the customer pays in tUSD8, the shop receives tUSD8 in its payout wallet, and Kova’s treasury covers the network fee in tQDAY.

> **Testnet status:** This repository doesn’t publish a public checkout deployment or a live sale. A fresh clone opens the app and shows **Awaiting deployment**. You can explore the screens or run a complete sale on a disposable local chain. USDT payments and naira bank withdrawals aren’t part of this build.

<p align="center">
  <img src="docs/readme/payments-mobile.png" alt="Payments home with the New checkout action and payment history marked unavailable" width="245">
  <img src="docs/readme/checkout-mobile.png" alt="A draft ₦15,000 checkout with no merchant selected and Review checkout disabled" width="245">
</p>

## Follow a bill

1. **Open the shop.** In **Profile**, the owner registers a business name, handle and payout wallet. The owner pays gas for this one-time registration. A Kova operator verifies the business before it can bill a customer.
2. **Make the bill.** The cashier chooses the shop in **Checkout** and enters a naira amount. Kova uses a published USD/NGN rate to quote the tUSD8 total for five minutes. The cashier reviews the fee and payout, then shares the link or shows the QR. Sharing doesn’t move money.
3. **Approve the payment.** The buyer checks the payee and total, then signs one authorization in their EVM wallet. They need tUSD8 but no merchant profile or tQDAY. A treasury-funded relayer submits the transaction. If sponsorship is unavailable, checkout stops instead of charging the buyer gas.
4. **Confirm the sale.** The cashier waits for **Bill paid**, not a screenshot from the buyer. Proceeds go straight to the payout wallet. Either party can open the receipt; the shop can export recent confirmed sales from **Activity**.

### What does the receipt prove?

The [checkout contract](contracts/src/KovaCheckout.sol) checks Kova’s signed quote and the buyer’s EIP-3009 authorization. The authorization nonce ties the payment to this checkout and order ID. The contract rejects a second payment for the same order.

Kova builds the receipt from the confirmed `PaymentReceived` event. **Receipts → Verify a saved receipt** checks the saved JSON against Kova’s published ML-DSA-65 key. Changing the amount breaks the seal. The post-quantum signature is on the **receipt**; it doesn’t replace the buyer’s EVM wallet signature. See the [receipt verifier](app/api/receipt/verify/route.ts) and the [API and signing payloads](docs/api.md).

## Run locally

Use Node.js 22 or newer and npm. You don’t need a wallet, keys or faucet funds to open the interface.

```sh
git clone https://github.com/eminentcodes/kova.git
cd kova
npm ci
npm run dev
```

Open `http://localhost:3000` for the landing page. Choose **Open app**, or go directly to `http://localhost:3000/app`. To issue bills on Aevum, use the [testnet operator guide](docs/operations.md) rather than the local verification commands below.

## Verify a payment

From the repository root, run:

```sh
npm test
npm run test:local
```

`npm test` compiles the contracts, checks their bytecode for Shanghai compatibility, tests receipt signatures and checks TypeScript. The second command needs Anvil on `PATH` or `KOVA_ANVIL` set to its executable. It deploys the contracts to a fresh local chain with disposable wallets; it doesn’t use `.env.local` or send anything to Aevum.

The [settlement test](scripts/test-local.mjs) pays a **10 tUSD8** bill. At the default 0.5% fee it checks that **9.95 tUSD8** reaches the shop, **0.05 tUSD8** reaches the treasury, and the buyer spends **zero native gas**. It also retrieves the receipt by transaction hash and order ID, verifies the original and rejects an edited copy.

| If you want to… | Start here |
| --- | --- |
| Follow the merchant and buyer screens side by side | [Walk through a sale](docs/walkthrough.md) |
| Try wallet signing, QR sharing and receipt downloads on a local chain | [`npm run test:wallet`](scripts/check-wallet-flows.mjs) and [browser prerequisites](docs/operations.md#browser-checks) |
| Check phone layouts, keyboard navigation and unavailable checkout | [`npm run test:mobile`](scripts/check-mobile.mjs) against the running app |
| Inspect the current implementation or its original design | [Contracts](contracts/src) · [API reference](docs/api.md) · [Original architecture notes](docs/architecture.md) |

Kova is unaudited testnet software. It doesn’t hold a merchant balance or provide a bank off-ramp.
