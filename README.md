> **Judging Kova?** Start with the [judge’s guide](JUDGE.md). To check a payment without a wallet, open the [proof index](PROOFS.md).

<div align="center">

<img src="public/kova-mark.svg" alt="Kova" width="80" height="80">

# Kova

**Naira on the bill. Dollars in the till.**

A merchant checkout for QDay Aevum testnet. Show a QR code at the counter or send the same bill by link. The customer checks the business, signs for the tUSD8 total, and pays no native gas. Both sides can verify the receipt.

<img src="docs/readme/landing-desktop.png" alt="Kova’s desktop landing page with the naira checkout, payment links, receipts and fees navigation, and Open app button" width="960">

</div>

## Start here

| Open | What you can do |
| --- | --- |
| [Judge’s guide](JUDGE.md) | Follow the merchant and buyer screens; see what each check should show. |
| [Proofs](PROOFS.md) · [signed receipt](docs/proofs/anvil/receipt.json) | Inspect a settled local bill, its checkout event, fees and receipt seal. No account or faucet needed. |
| [Public Aevum deployments](PROOFS.md#public-aevum-deployment) | Open both creation transactions or verify the bytecode and settings yourself. |
| [Run locally](#run-locally) | Open the landing page and main app. A fresh clone shows **Awaiting deployment**, not sample sales. |
| [Merchant walkthrough](docs/walkthrough.md) · [operator setup](docs/operations.md) | Register and verify a shop, fund sponsored gas, issue a bill and reconcile a sale on a configured deployment. |

**What’s live:** the payee and checkout contracts are deployed on public Aevum. The saved **payment** ran on disposable Anvil; it is not a public customer transaction. This repository does not publish a hosted frontend or demo video. The specimen on the landing page is an illustration, not the signed receipt in the proof index.

**Contents:** [Problem](#the-problem) · [What shipped](#what-shipped) · [Payee confirmation](#confirmation-of-payee) · [Payment flow](#follow-a-bill) · [Security](#what-the-signatures-protect) · [Verification](#verify-a-payment) · [Network](#network-and-addresses) · [Code and API](#code-and-api) · [Setup](#run-locally)

## The problem

A customer orders something over chat. The shop quotes ₦15,000 and sends a wallet address. The buyer still has to work out the token amount, decide whether the address belongs to the shop, and get gas. A screenshot sent back to the cashier doesn’t tell them which bill actually cleared.

Kova gives the order an ID and a verified payee before the customer signs. After settlement the cashier checks **Bill paid** on their own screen, and either party can look the receipt up again by order ID or transaction hash.

## What shipped

| Part | Implemented behavior | Where to try it |
| --- | --- | --- |
| Landing | Desktop and mobile entry, checkout walkthrough, QR/link illustrations and interactive fee example | `/` → **Open app** |
| Profile | Register a business name, handle and payout wallet; look up a business and see its verification state | `/app/profile` |
| Checkout | Price in naira, review the tUSD8 total and merchant fee, share a five-minute quote by link or QR | `/app/checkout` |
| Customer payment | Check the shop and total; authorize one transfer. The relayer pays network gas | `/pay/[id]`, using a bill issued by Checkout |
| Receipts | Rebuild a receipt from the settlement event, download signed JSON, look up a sale, or verify a saved copy | `/receipt/[id]` · `/app/receipts` |
| Activity | Read up to 20 confirmed payments from the last 5,000 blocks and export the displayed rows as CSV | `/app/activity` |

The shop receives **tUSD8 directly in its payout wallet**. There is no bank withdrawal, production USDT collection or in-app balance to cash out. Old personal-transfer links have a recovery path on their original deployment; Kova no longer creates them.

## Confirmation of payee

A business name in a payment link is not enough. In Kova, the owner registers a payout wallet and an operator verifies the business. The quote service resolves that verified handle; the buyer’s screen checks that the payee matches the signed bill. The checkout contract checks verification again when it settles. This is what Kova contributes to the **Confirmation of Payee** track, not a claim that a bank or independent identity provider has verified the shop.

## Follow a bill

```mermaid
sequenceDiagram
    participant Shop
    participant Kova
    participant Buyer
    participant Checkout as Checkout contract
    Shop->>Kova: Verified handle and naira price
    Kova-->>Shop: Signed quote, payment link and QR
    Shop-->>Buyer: One bill by either route
    Buyer->>Kova: Signed token authorization
    Kova->>Checkout: Relayer submits and pays native gas
    Checkout-->>Shop: Net proceeds to payout wallet
    Checkout-->>Kova: PaymentReceived event
    Kova-->>Buyer: Receipt tied to order and transaction
```

The server quotes against a published USD/NGN reference. It rejects a stale or unusable rate rather than inventing one. Treasury sponsorship is separate from the merchant’s default 0.5% fee: on the [recorded 10 tUSD8 bill](PROOFS.md#recorded-sale), the shop received 9.95, the treasury received 0.05, and the buyer spent zero native gas. The shop owner still needs gas for their one-time profile registration.

| Bill state | What it means |
| --- | --- |
| Draft | The cashier entered an amount. No signed order exists yet. |
| Quoted / unpaid | The link and QR open the same order. Sharing or opening it moves no funds. |
| Expired / unpaid | The customer must request a new bill. A wallet prompt isn’t confirmation. |
| Paid | The contract recorded the order. The cashier can retrieve the receipt instead of collecting again. |

## What the signatures protect

| Signed record | What Kova checks |
| --- | --- |
| Merchant quote | Kova’s quote signer commits to the order ID, merchant payout, token amount, expiry and FX digest. The contract rejects a wrong signer, unverified payout, expired quote or already-paid order. |
| Buyer authorization | The wallet signs an EIP-3009 `ReceiveWithAuthorization` for the checkout contract and the exact amount. Its nonce depends on the checkout address and order ID. The relayer can submit it, not rewrite it. |
| Saved receipt | The receipt service reconstructs fields from `PaymentReceived`, hashes canonical JSON with SHA-256 and signs with ML-DSA-65. Verification pins the issuer’s published key; changing the amount breaks the seal. |

The post-quantum signature protects the **receipt**, not the buyer’s EVM transaction. It does not prove legal identity, delivery of goods, a bank deposit or a mainnet balance. The [judge’s guide](JUDGE.md#what-each-check-establishes) separates these claims.

## Verify a payment

From the repository root after `npm ci`:

```sh
npm run proof:verify   # Offline: verify the saved local receipt against its event and public key
npm run proof:aevum    # Read-only: check the two public Aevum deployments
```

To settle a new bill yourself, run `npm test` and `npm run test:local -- --export-proof`, then `npm run proof:verify -- .cache/local-sale`. This needs Anvil on `PATH` or `KOVA_ANVIL` pointing to its executable. It generates fresh wallets on loopback and does not use the project’s operator key. Open [PROOFS.md](PROOFS.md) for the archived order ID, transaction, key fingerprint, failure checks and latest browser-test result.

## Network and addresses

| Aevum testnet, chain ID `44005` | Address or setting |
| --- | --- |
| RPC / gas currency | `https://rpc-test.qday.info` / tQDAY (18 decimals) |
| Settlement asset | tUSD8 (6 decimals), `0x456569838f1d43009A91ebA4263147Afd7233483` |
| KovaRegistry | [`0x3a20ad381723d249c1d4835edabd48c849d67cc5`](https://explorer-test.qday.info/address/0x3a20ad381723d249c1d4835edabd48c849d67cc5) |
| KovaCheckout | [`0x7cccbfe106f3e07869035ec6783e9bf9eec0227f`](https://explorer-test.qday.info/address/0x7cccbfe106f3e07869035ec6783e9bf9eec0227f) |

The [public manifest](deployments/aevum.json) records both deployment transactions and roles. New deployments contain only the two merchant contracts; legacy transfer recovery is not a feature of this deployment.

## Code and API

| Layer | Implementation |
| --- | --- |
| Web | Next.js 15, React 19 and TypeScript. [Landing page](components/site/FrontDoor.tsx) · [merchant and customer screens](components/workspace) |
| Settlement | Solidity 0.8.24 targeting Shanghai, using viem for reads and transaction submission. [Payee records](contracts/src/KovaRegistry.sol) · [checkout](contracts/src/KovaCheckout.sol) |
| Rates and gas | [USD/NGN reference and freshness checks](lib/server/fx.ts) · [sponsorship checks](lib/server/sponsorship.ts) |
| Receipts | [Event lookup](lib/server/chain.ts) · [receipt signing](lib/server/pqc.ts) · [signature verification](lib/pqc.ts) |
| Tests | [Local settlement](scripts/test-local.mjs) · [production wallet browser suite](scripts/check-wallet-flows.mjs) · [responsive UI](scripts/check-mobile.mjs) |

| API | Used for |
| --- | --- |
| `GET /api/merchants/:handle` · `POST /api/quote` | Check the payee and issue a signed, expiring bill. |
| `GET /api/relay/pay` · `POST /api/relay/pay` | Check sponsorship before asking for a signature, then submit the authorized payment. |
| `GET /api/orders/:id` · `GET /api/merchants/:handle/payments` | Read payment status and confirmed activity. |
| `GET /api/receipt?tx=…` or `?orderId=…` · `POST /api/receipt/verify` | Retrieve a confirmed receipt or verify saved JSON. |
| `GET /.well-known/kova-pqc.json` | Read this instance’s published receipt key. |

See the [API reference](docs/api.md) for request bodies and errors. The [original design notes](docs/architecture.md) describe earlier proposals too; use the implemented-features table and proofs for current behavior.

## Run locally

Use Node.js 22+ and npm. No wallet or funds are needed to view the interface.

```sh
git clone https://github.com/eminentcodes/kova.git
cd kova
npm ci
npm run dev
```

Open `http://localhost:3000`, then choose **Open app**. `/app` is the merchant home. Reviewers do **not** need to redeploy contracts. The [operator guide](docs/operations.md) explains how to configure an instance, fund its relayer, verify a shop and run the browser suites. Keep signing keys off the client.

## Credits and license

Kova is maintained in [eminentcodes/kova](https://github.com/eminentcodes/kova). The project uses QDay Aevum testnet, ExchangeRate-API’s USD/NGN reference, the Noble cryptography libraries and Host Grotesk. See [package versions](package.json) and the [font’s OFL notice](public/fonts/HostGrotesk-OFL.txt). This repository does not currently include a project-wide license. Kova is unaudited testnet software.
