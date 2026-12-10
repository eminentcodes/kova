# Kova

Kova is a merchant checkout for naira-priced bills on QDay Aevum Testnet. A shop shares a payment link or displays its QR code. Both open the same signed bill for the same verified business. The customer authorizes the tUSD8 amount; a treasury-funded relayer pays the tQDAY network fee. The merchant and customer can verify the resulting ML-DSA-65 receipt.

Open `/` for the landing page, then choose **Open app** to enter the payment desk. Run `npm install` and `npm run dev` to serve it locally.

[Walk through a sale](docs/walkthrough.md) from setting up a shop to checking what reached its wallet.

| Screen | Route |
| --- | --- |
| Payment desk | `/app` |
| Checkout: enter an amount, review the split, share a payment link or QR | `/app/checkout` |
| Merchant activity and CSV export | `/app/activity` |
| Receipt lookup and signed JSON verification | `/app/receipts` |
| Profile: register a business, check verification and payout wallet | `/app/profile` |
| Customer checkout and receipt | `/pay/[id]`, `/receipt/[id]` |

With no deployment configured, Checkout cannot issue bills. The desk shows the deployment state instead of example balances, merchants or receipts. The landing-page illustrations are examples, not transaction history. Testnet operation requires the deployed contract addresses at build time and the server keys described below. Use an injected EVM wallet for signing.

## Status

Implemented and verified locally:

- Shanghai-safe contracts compile with `solc 0.8.24` and `viaIR`.
- `scripts/check-shanghai.mjs` rejects Cancun opcodes in deployed bytecode.
- Signed merchant quotes, 0.5% checkout fee split, EIP-3009 payment relay.
- Treasury-funded payment relay with no fallback to charging customers gas.
- On-chain merchant lookup and verification.
- ML-DSA-65 receipt sealing and pinned-key verification.
- Key generation, merchant seeding, funding, and end-to-end smoke scripts.
- TypeScript check and PQC/ABI self-test pass.

On December 10, 2026, the deployment script ran on a private fork of Aevum at block `5329569`. All three contracts had bytecode, and the configured token, owners, registry, fee, treasury, quote signer and claim relayer matched the contract reads. The rehearsal used disposable wallets and sent no public transactions.

The public testnet deployment still needs faucet tQDAY in the operator wallet. `npm run deploy` writes `deployments/aevum.json` after deploying the registry and checkout. New deployments do not include personal transfers.

## Network

| Item | Value |
| --- | --- |
| Network | QDay Aevum Testnet |
| Chain ID | `44005` |
| RPC | `https://rpc-test.qday.info` |
| Explorer | `https://explorer-test.qday.info` |
| Gas token | tQDAY, 18 decimals |
| Settlement token | tUSD8, 6 decimals |
| tUSD8 | `0x456569838f1d43009A91ebA4263147Afd7233483` |
| Merchant fee | 0.5% (50 bps) |

"Gasless" means Kova's relayer sponsors the network fee. The network still
charges a fee; the customer and recipient do not hold tQDAY to pay it.

## How it works

### Merchant checkout

1. `POST /api/quote` resolves a verified handle and returns a signed quote.
2. The customer wallet signs an EIP-3009 `ReceiveWithAuthorization` to the
   checkout contract. It does not submit a transaction.
3. `POST /api/relay/pay` validates the quote, merchant, payer balance, and
   authorization window, then the relayer submits `payWithAuthorization`.
4. The contract pays the merchant 99.5%, sends 0.5% to treasury, and emits
   `PaymentReceived`.
5. `GET /api/receipt?tx=...` rebuilds a receipt from the event and seals it
   with ML-DSA-65.

### Funding sponsored bills

The checkout fee (default 0.5% of the bill in tUSD8) comes out of merchant proceeds. It cannot pay a native network fee. Keep tQDAY in the treasury and pre-fund a separate, limited-balance relayer. Kova never uses the treasury signing key to handle a customer request.

After deployment, `npm run treasury:gas` reads the treasury address from the checkout contract and previews the shortfall to `RELAYER_GAS_TARGET` (default 0.02 tQDAY). Transfer that amount from the treasury wallet to the displayed relayer, or run `npm run treasury:gas -- --send` **only if the operator wallet is the treasury**. The command verifies the chain and token and sends only the shortfall. Never put a separate treasury signing key in the web app.

Kova checks sponsorship before issuing a quote and before the customer signs. The preflight requires a reserve for 250,000 gas units at the current gas price; the relay then estimates the actual signed payment before broadcasting. If funding or the relay budget runs out, checkout returns 503 rather than asking the customer for tQDAY. Testnet settlement is in tUSD8, not USDT or a withdrawable naira bank balance.

### Historical transfer links

New personal transfers are retired. Both creation endpoints return HTTP 410 without signing or sending a transaction. `/app/drops` returns to the desk. Existing `/claim/[id]` links can still show status, claim, or refund expired funds on the original deployment when its `NEXT_PUBLIC_LINKDROP_ADDRESS` and relayer are configured. This address is not required for merchant checkout.

The full request and response contract is in [docs/api.md](docs/api.md).

## Quick start

Requirements: Node.js 22+, npm, and a funded Aevum testnet wallet.

```bash
npm install
npm run compile
npm run check:shanghai
npm run keys
```

`npm run keys` writes local keys and PQC keys to `.env.local`, and prints the
operator, relayer, quote signer, demo payer, and merchant addresses. It never
prints private keys.

Fund the operator with **testnet tQDAY**. tUSD8 pays a bill, not the network fee.

- **Without connecting a wallet:** the [official Aevum starter kit](https://github.com/qday-io/aevum-starter-kit) documents a faucet for Builder Challenge participants. Join the [QDay Discord](https://discord.gg/bYPhjmrSfK), react in `#verify`, then run `/faucet <operator address>`. It offers 1 tQDAY and 5 tUSD8 once per Discord account and once per recipient address. No mainnet balance is required.
- **With a wallet:** use the [QDay web faucet](https://faucet.qday.info/en). The recipient must meet its mainnet balance check.

Once the operator has tQDAY, run:

```bash
npm run deploy
```

After deployment, restart the local server or rebuild the hosted app so it uses the new addresses. Fund the relayer from the treasury as described above. Register a business you control in **Profile**, verify its handle with `npm run verify-merchant -- <handle> true`, then choose that handle in Checkout. The payer needs test tUSD8. No demo merchants are required. `npm run seed`, `npm run fund-demo` and `npm run smoke` are optional operations for dedicated test wallets, not deployment steps.

`npm run fund-demo` funds only the disposable demo payer with tUSD8 from the operator (or `DEMO_FUNDER_PRIVATE_KEY`). It does not top up the relayer or create a demo sale.

Useful checks:

```bash
npm test                  # compile, opcode gate, PQC/ABI self-test, typecheck
npm run test:local        # real contracts and route handlers on disposable Anvil
npm run test:wallet       # production UI and signed wallet flows on disposable Anvil
npm run test:mobile       # browser checks, including the unfunded state, on port 3000
npm run smoke -- --dry-run
npm run verify-merchant -- lagoscoffee false
```

`test:local` requires Anvil on `PATH` or `KOVA_ANVIL` pointing to its executable. It runs the real registry, checkout, and transfer contracts with a test-only six-decimal EIP-3009 token. It creates fresh accounts and receipt keys in memory, checks balances, verifies the receipt and an edited copy, and exercises both claim and refund. It does not load `.env.local` or contact Aevum.

`test:wallet` adds Chromium and a reachable USD/NGN feed. It builds an isolated production server without copying `.env.local`, signs transactions with disposable accounts on loopback, and checks wallet registration, checkout QR, settlement, receipt downloads and seals, activity CSV, private claims and expired refunds. It uses the same Playwright settings as `test:mobile`. No public transaction is sent.

`test:mobile` uses `http://127.0.0.1:3000` by default; set `KOVA_TEST_ORIGIN` to check a different server. It requires Playwright Core with Chromium. If they are installed outside this project, point `KOVA_PLAYWRIGHT` to its module entry and `KOVA_CHROME` to the browser executable. It checks that undeployed payment APIs return 503 and old preview URLs cannot produce a payment, plus keyboard dismissal, browser back and overflow at 320, 768 and 1280 pixels. On a configured network set `KOVA_TEST_MERCHANT` to a verified handle to check an actual signed quote and QR without paying it.

## Contracts

- `contracts/src/KovaRegistry.sol` - handles, payout addresses, verification.
- `contracts/src/KovaCheckout.sol` - signed quotes, EIP-3009 settlement, fee split.
- `contracts/src/KovaLinkDrop.sol` - escrow, recipient-signed claim, sender-signed refund.
- `contracts/src/lib/EIP712.sol` - local Shanghai-safe EIP-712 base.
- `contracts/compile.mjs` - solc 0.8.24, Shanghai, `viaIR`, artifact generation.

ABIs are written to `lib/abi/` and full artifacts to `contracts/out/`.

## Security model

- The customer's EIP-3009 signature binds the amount, destination, and nonce.
- The merchant quote is signed by Kova and verified by the contract; the
  relayer cannot swap merchant or amount.
- `KovaCheckout` checks the registry's verified flag before accepting a payment.
- The app requires a recipient signature for claims. The private link is a bearer credential: until settlement, trust anyone who receives it, including the relayer.
- Refunds require a sender signature and only work after expiry.
- Receipts are rebuilt from chain events, canonicalized, hashed with SHA-256,
  and signed with ML-DSA-65. Verification pins Kova's published public key.
- Relay routes are rate limited per IP and per wallet, deduplicated in flight,
  and share a daily transaction cap.

This is testnet software and is not audited. The relayer is trusted to submit
transactions and pay gas; it cannot change signed payment terms. See
[docs/architecture.md](docs/architecture.md) for the full trust-boundary table.

## Constraints

- Aevum targets Shanghai. Contracts must not use Cancun opcodes; the opcode
  gate is part of `npm test`.
- OpenZeppelin 5.6's `EIP712` imports `Bytes.sol`, which uses `mcopy`. Kova uses
  a local EIP-712 base instead.
- Signed quotes use [ExchangeRate-API](https://www.exchangerate-api.com)’s published daily USD/NGN reference rate, with the observation timestamp included in the signed FX data. The server refuses to quote if it has no usable rate less than 48 hours old. There is no fixed-rate fallback. tUSD8 is a test dollar, not a redeemable USD balance.
- On Windows, if Node cannot establish the HTTPS connection to the rate feed, the server retries that same URL using Windows’ built-in HTTPS client (`curl.exe`). Both paths apply the same currency and freshness checks.
- Event reads use 1,000-block chunks because of the Aevum RPC limit.
- The activity view reads at most 20 payments from the most recent 5,000 blocks;
  its totals are for the displayed payments, not lifetime balances.

## Docs

- [docs/api.md](docs/api.md) - client integration and signing payloads.
- [docs/architecture.md](docs/architecture.md) - contracts, sequences, trust model.
- [projectplan.md](projectplan.md) - product plan and demo script.
