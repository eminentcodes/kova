# Judge’s guide: Kova

[Two-minute demo](demo/kova-demo.mp4) · [Desktop landing page](docs/readme/landing-desktop.png) · [Proof index](PROOFS.md) · [Run the app](README.md#run-locally)

**Review question:** Can a buyer see which business will receive their money, approve just one bill, and later check a receipt against the settled sale? The interface, a signed example and the contract test give you three different ways to answer. You don’t need a funded wallet for any of the steps below.

## 1. Inspect the app with no wallet

Run `npm ci` with Node.js 22+, then `npm run dev`. Open `http://localhost:3000`.

| Action | What to look for |
| --- | --- |
| Start on the landing page. Use **Fees** and select ₦30,000. | The illustration splits ₦150 in fees from ₦29,850 in merchant proceeds. It is not a transaction. |
| Choose **Open app → New checkout**, then select **₦15,000**. | The cashier can choose a business and enter a bill. Without deployed contracts, **Review checkout** stays disabled; no shareable bill or QR appears. |
| Open **Profile → Set up profile**. | Registration explains the deployment requirement. With contracts configured, the shop registers its payout wallet; registration alone does not give it a verified badge. |
| Open **Receipts** and then **Activity**. | Receipt lookup and saved JSON verification are separate actions. Activity does not invent a sale when the chain is unavailable. |

## 2. Check a receipt, not a screenshot

**For the payment you see in the film:** run `npm run proof:verify -- demo/proof`. The ₦15,000 bill settled for **10.893402 tUSD8**, of which **10.838935** reached Loom & Hem. The buyer spent zero native gas, and changing the saved amount invalidates the seal. The [record and chapter list](demo/README.md) identify the footage, wallets and network. The coffee example below is a separate run.

From the project root, run `npm run proof:verify`. This reads the [saved receipt](docs/proofs/anvil/receipt.json) and [run record](docs/proofs/anvil/run.json). It makes no RPC calls and sends no funds. Compare the printed transaction, block and key fingerprint with [the recorded sale](PROOFS.md#recorded-sale).

Look for **10 tUSD8 gross, 9.95 to the shop, 0.05 to the treasury**. The verifier decodes the checkout event, checks the ML-DSA-65 seal using the public key from this run, and rejects a copy whose amount was changed. The network for this sample was local Anvil, **not** public Aevum. Do not paste it into a deployment with a different receipt key and expect it to verify.

## 3. Reproduce the sale

Install Anvil or set `KOVA_ANVIL` to its executable. Run `npm test`, then `npm run test:local -- --export-proof`. The test deploys fresh contracts, registers a shop, verifies its payout address, signs a bill with a disposable payer, and submits the payment from the relayer. The token and exchange-rate response are test fixtures; the contract execution, transaction log and balance reads are real on that chain.

Run `npm run proof:verify -- .cache/local-sale` to verify **your** run. Expect different wallets, keys, order ID and transaction hash. The amounts and checks should agree. To exercise the same actions through a browser, see the [browser prerequisites](docs/operations.md#browser-checks) and the [latest results](PROOFS.md#verification-status).

## What each check establishes

| Review point | Evidence | What it doesn’t establish |
| --- | --- | --- |
| Confirmation of payee | The [quote service](app/api/quote/route.ts) refuses an unverified shop. The [checkout contract](contracts/src/KovaCheckout.sol) checks the payout’s verification again at settlement. | Kova’s verification is an operator decision, not legal identity or bank account verification. |
| Sponsored payment | The [local test](scripts/test-local.mjs) removes the gas reserve, confirms the order remains unpaid, then funds the relayer and settles. | Gas is not free. The treasury must fund the relayer in native tQDAY on Aevum. |
| One payment per bill | After settlement, the same order reports paid and a repeat relay attempt returns `409`. | A link, QR or wallet prompt alone does not prove payment. |
| Receipt integrity | [Offline check](scripts/verify-proof.mjs) compares the signed content to the recorded event and rejects an edit. | The receipt key does not sign the buyer’s transaction or prove delivery of goods. |

## 4. Verify the public deployment

Run `npm run proof:aevum` or open [both successful Aevum transaction records](PROOFS.md#public-aevum-deployment). Compare the contract addresses and current fee with the [manifest](deployments/aevum.json). This is read-only and does not require faucet funds. These records establish contract deployment, **not a public sale**. For the merchant and customer flow with a configured, funded sponsor, use [Walk through a sale](docs/walkthrough.md).
