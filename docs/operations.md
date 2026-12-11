# Running Kova on Aevum testnet

You can [open the app locally](../README.md#run-locally) without keys. Use this guide if you intend to deploy contracts and issue payable test bills. Keep the operator wallet separate from the web server.

**For this deployment, do not redeploy.** The [Aevum manifest](../deployments/aevum.json) contains the existing registry, checkout, quote signer and deployment block. Run `npm run proof:aevum` to check them without a wallet. Use the manifest values for `NEXT_PUBLIC_REGISTRY_ADDRESS`, `NEXT_PUBLIC_CHECKOUT_ADDRESS`, `NEXT_PUBLIC_QUOTE_SIGNER_ADDRESS` and `NEXT_PUBLIC_DEPLOY_BLOCK` when configuring a frontend for this instance. Only its operator has the corresponding server keys. Contract deployment alone does not fund the relayer or verify a shop.

## Network and funds

These are the [network defaults in the app](../lib/chain.ts), not a report of RPC or faucet availability.

| Setting | Value |
| --- | --- |
| Network / chain ID | QDay Aevum Testnet / `44005` |
| RPC | `https://rpc-test.qday.info` |
| Explorer | `https://explorer-test.qday.info` |
| Native gas token | tQDAY, 18 decimals |
| Settlement token | tUSD8, 6 decimals; `0x456569838f1d43009A91ebA4263147Afd7233483` |

The deployer needs native tQDAY. So does the shop owner for their one-time profile registration. Customers need tUSD8 to pay a bill, not tQDAY. The [Aevum starter kit](https://github.com/qday-io/aevum-starter-kit) lists the testnet funding options.

## Deploy and open checkout

1. With Node.js 22+ and npm, run `npm ci`, then `npm test`. The compiler writes the ABIs to `lib/abi/` and the deployment artifacts to `contracts/out/`.
2. On the operator’s machine, run `npm run keys`. It creates missing role keys in `.env.local` and prints wallet addresses. Fund the **operator address** with testnet tQDAY. Keep the file out of Git; see [`.env.example`](../.env.example) for configuration names.
3. Skip deployment for the recorded instance. For a separate new instance with no existing deployment information, `npm run deploy` sends the two creation transactions, writes `deployments/aevum.json`, and updates the local public contract addresses. It refuses to overwrite an existing deployment. New deployments do not include personal transfers.
4. Fund the relayer from the treasury (below). For a hosted app, set the public addresses at **build time** and configure the relayer, quote signer and receipt-signing keys on the server only. Never give the web app the operator or treasury signing key. Restart the local server or rebuild the hosted app after changing public addresses.
5. In **Profile**, register the shop with its payout wallet. On the operator’s machine run `npm run verify-merchant -- <handle> true`, replacing `<handle>` with the registered handle. Refresh the profile, then choose the verified business in **Checkout**. The customer uses an injected EVM wallet holding test tUSD8.

Before there are contract addresses, `GET /api/health` returns `503` with `reason: contracts_not_configured`. That’s expected; balances and receipts aren’t seeded to make the books look active.

## Host on Vercel

Import `eminentcodes/kova` with the **Next.js** preset. Under **Settings → Build and Deployment → Root Directory**, leave the path blank (or choose `.` in the folder picker). This is the top level containing `package.json`, `vercel.json` and `app/`. Do not choose `app/` or `demo/`. Leave **Output Directory** on its framework default. The [build config](../vercel.json) runs npm in the selected directory using Node 22.x. It builds the web app, not the Aevum contracts.

If a log says Next.js compiled but Vercel could not find `/vercel/build/demo/.next`, clear `demo` from **Root Directory**, save, then redeploy the latest `main` commit. Changing **Output Directory** to `demo/.next` will not fix it: `demo/` contains the film sources, not the Next.js app.

For a UI preview, deploy without secrets. `/` opens the landing page and `/app` opens the merchant app. Without contract addresses, `/api/health` must return `503` with `contracts_not_configured`. Don’t give a preview deployment funded keys just to make its health check green.

For an instance accepting **test payments**, set the following in the project’s **Production** environment and redeploy:

| Setting | Value or source |
| --- | --- |
| `NEXT_PUBLIC_RPC_URL`, `NEXT_PUBLIC_CHAIN_ID`, `NEXT_PUBLIC_TUSD8_ADDRESS` | `rpc`, `chainId` and `tusd8` in the [public manifest](../deployments/aevum.json). |
| `NEXT_PUBLIC_REGISTRY_ADDRESS`, `NEXT_PUBLIC_CHECKOUT_ADDRESS`, `NEXT_PUBLIC_QUOTE_SIGNER_ADDRESS`, `NEXT_PUBLIC_DEPLOY_BLOCK` | `registry`, `checkout`, `quoteSigner` and `deployBlock` from that same manifest. Public values must be present at build time. Leave the legacy link-drop address unset. |
| `RELAYER_PRIVATE_KEY`, `QUOTE_SIGNER_PRIVATE_KEY` | Server only. Use the funded test relayer and the signer that matches the deployed checkout. |
| `PQC_KEY_ID`, `PQC_PUBLIC_KEY_BASE64`, `PQC_SECRET_KEY_BASE64` | The matching receipt issuer ID and key pair. Keep the secret key server only so prior receipts from this issuer can still be checked. |

Do not import `.env.local` wholesale or provide operator, treasury, or demo-user private keys. Fund the **relayer** with test tQDAY and verify the shop separately. After deployment, check `/api/health` for HTTP `200` and `sponsorshipAvailable: true` before issuing a test bill. If it returns `503`, the interface can still load, but that is not a successful checkout test.

The [upload allowlist](../.vercelignore) only admits the app, its dependencies’ manifests, static assets and build configuration. Demo media, raw captures, local keys and caches are not part of the deployment. Relay quotas and reservations are currently in process memory; use a shared, atomic store before treating those limits as a public, multi-instance spending control.

## Keep customer gas sponsored

The default 0.5% fee comes out of the merchant’s tUSD8 proceeds. It cannot cover a native gas charge. The treasury funds a separate relayer with tQDAY.

`npm run treasury:gas` is a preview: it reads the treasury from the checkout contract, checks the relayer balance and reports the shortfall to `RELAYER_GAS_TARGET` (default `0.02` tQDAY). Transfer the shortfall from the treasury wallet. If the operator **is** the treasury, `npm run treasury:gas -- --send` can send that top-up. The checkout server doesn’t need that key.

Before issuing a quote or asking for the buyer’s signature, Kova checks the relayer’s reserve for 250,000 gas units at the current gas price. It estimates the signed transaction before sending. An empty reserve or exhausted relay budget stops checkout; the buyer never gets a fallback request to pay gas.

## Browser checks

`npm run test:mobile` needs a running app (default `http://127.0.0.1:3000`), Playwright Core and Chromium. Set `KOVA_TEST_ORIGIN` for another server. For tools installed outside this project, set `KOVA_PLAYWRIGHT` to the module entry and `KOVA_CHROME` to the browser executable. With a configured deployment, `KOVA_TEST_MERCHANT` can name a verified shop for the quote and QR check; it does not pay the bill.

`npm run test:wallet` uses the same browser settings plus Anvil and a reachable USD/NGN feed. Run `npm test` first to compile the contracts. It builds an isolated production app and exercises signing, settlement, receipt verification and Activity on a disposable chain. It doesn’t send public transactions.

## Operational limits

- **Exchange rates:** [the quote service](../lib/server/fx.ts) uses ExchangeRate-API’s published USD/NGN reference. If it cannot get a usable observation less than 48 hours old, it won’t issue a bill. There is no fixed-rate fallback.
- **Activity:** up to 20 confirmed sales from the last 5,000 blocks. The totals and CSV describe that window, not lifetime revenue. Event reads use 1,000-block chunks.
- **Historical transfers:** new personal-transfer requests return HTTP `410`. Existing `/claim/[id]` links can still use their original deployment if `NEXT_PUBLIC_LINKDROP_ADDRESS` and its relayer are configured. That address is optional for merchant checkout.
- **Operator checks:** `npm run smoke -- --dry-run` checks configuration and funding without sending a sale. `npm run seed` and `npm run fund-demo` are optional tools for dedicated test wallets, not deployment steps. `fund-demo` funds the demo payer with tUSD8, not the relayer with gas.
