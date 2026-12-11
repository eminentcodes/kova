# Kova: deployment and payment proofs

[Judge’s guide](JUDGE.md) · [What shipped](README.md#what-shipped) · [Operator guide](docs/operations.md)

These are two separate records. **Public Aevum** has the two contract creation transactions. **Local Anvil** has the completed sale, fee split and signed receipt. Neither deployment transaction is a customer payment.

## Public Aevum deployment

Network: QDay Aevum Testnet, EVM chain ID `44005`. The [deployment manifest](deployments/aevum.json) lists the public role addresses and both transaction hashes.

| Contract | Address | Successful creation transaction | Block |
| --- | --- | --- | ---: |
| KovaRegistry | [`0x3a20ad381723d249c1d4835edabd48c849d67cc5`](https://explorer-test.qday.info/address/0x3a20ad381723d249c1d4835edabd48c849d67cc5) | [`0x7f443d2a…8847`](https://explorer-test.qday.info/tx/0x7f443d2ab4d102d40aae5f635a995b8099cca217244d5dbf4d06c2796e698847) | 5,370,264 |
| KovaCheckout | [`0x7cccbfe106f3e07869035ec6783e9bf9eec0227f`](https://explorer-test.qday.info/address/0x7cccbfe106f3e07869035ec6783e9bf9eec0227f) | [`0x082abdab…75ef`](https://explorer-test.qday.info/tx/0x082abdab1c14490a6ed6ea173f5d813a3d45f7032ebd307ca3f8a11e620e75ef) | 5,370,275 |

After `npm ci`, run `npm run proof:aevum`. The [read-only verifier](scripts/verify-deployment.mjs) checks the RPC chain ID, successful receipts, created addresses and creation inputs against the compiled bytecode **and constructor arguments**. It reads the deployed code and checks the current owners, settlement token, payee contract, treasury, quote signer, 50-basis-point fee and pause flag. No wallet, signing key or gas is required. An RPC timeout is not a failed deployment.

At verification, deployment cost **0.0024272076 tQDAY** in total. The relayer held **0 tQDAY** then; the funding preview called for **0.02 tQDAY**. That preview sent no funds. The public checkout address is real, but this document does not claim a settled public customer payment.

## Payment in the film

The [Loom & Hem recording notes](demo/README.md#verify-the-sale) cover a different order from the fixed-rate coffee test below. The shop quoted ₦15,000 using the published USD/NGN feed. A disposable buyer wallet authorized **10.893402 tUSD8** in the running app. The local checkout event and balance reads show **10.838935** to the shop, **0.054467** to the treasury, and **zero native gas** from the buyer.

Verify the exact [signed receipt](demo/proof/receipt.json) and [raw event](demo/proof/run.json) with `npm run proof:verify -- demo/proof 9414814732a625e6f0d232d95d2d5a50f28c7e9dc1a83bc4b2bbd55bcc989114`. This sale ran on Anvil, chain `3148006`, block `10`; it has no public explorer link. The public Aevum records above verify deployments, not this payment.

## Recorded sale

[Signed receipt JSON](docs/proofs/anvil/receipt.json) · [Public run record and raw event](docs/proofs/anvil/run.json) · [Offline verifier](scripts/verify-proof.mjs)

`local_coffee` billed ₦15,000 on a disposable chain. This test fixes the rate at ₦1,500 per test dollar and uses a six-decimal test token. Those are deliberate test inputs, **not a live exchange-rate observation or public tUSD8**. The checkout executed, the test read wallet balances, and Kova signed the resulting receipt with a disposable ML-DSA-65 key.

| Field | Recorded value |
| --- | --- |
| Local chain / block | `3179795` / `10` |
| Local transaction | `0x713897f547ef5a1823a7f5a607025e1383f0fe9364e4fa97be59dcb3e159f325` |
| Order ID | `0x6127666dfd2879054b88509edb15818f20d36e32eca6ee08c14055a9bcdd0a73` |
| Signed receipt hash | `0xc7a1a89154d7b890eb19167339feaf54250bd3e8786f04884e405c2a964e8f14` |
| Gross / merchant / treasury | `10` / `9.95` / `0.05` tUSD8 |
| Gas | 232,190 units, charged to the relayer; buyer native balance stayed at zero |

Verify the event and signature offline. The last argument pins the SHA-256 fingerprint of the **local issuer’s public key** for this sample:

```sh
npm run proof:verify -- docs/proofs/anvil 4340d7f48dfdfb7ebbd5670c4e30ecd88cd1e79ede063a965b197ae01775a22b
```

The command decodes `PaymentReceived`, compares the order, payer, payout, amounts, FX hash and time to the signed receipt, and checks the recorded relayer gas debit. It also changes the amount in memory and confirms that the seal fails. This establishes consistency with the files in this repository. It is not independent public consensus evidence: the local chain is gone, and its hash has no Aevum explorer link.

## Reproduce it

With Node.js 22+, npm and Anvil installed:

```sh
npm ci
npm test
npm run test:local -- --export-proof
npm run proof:verify -- .cache/local-sale
```

Set `KOVA_ANVIL` if Anvil is not on `PATH`. The runner starts on loopback, generates disposable accounts, executes the contracts and writes only the signed receipt and public run record. It does not load `.env.local`. A new run has new addresses, keys and hashes; do not use the archived fingerprint for the new run.

## Verification status

| Check | Result recorded for the submission |
| --- | --- |
| Compile, Shanghai opcode check, signatures and TypeScript | Passed `npm test`, including all nine self-checks. |
| Local settlement and failure cases | Passed `npm run test:local`: unverified merchant blocked; stale FX or unfunded sponsor produces no bill or payment; duplicate payment rejected; receipt found by transaction and order. |
| Responsive app | Passed `npm run test:mobile` on the unconfigured app, including 320, 768 and 1280 px, keyboard dismissal, and rejection of preview links. |
| Production wallet browser run | Optimized build passed. Two runs stopped at the live USD/NGN quote with HTTP `503`. No bill was issued; the browser payment and receipt steps did **not** pass in that run. The local settlement result is separate. |
| Production dependencies | `npm audit --omit=dev` reported one critical (`next`) and two high (`postcss`, `sharp`) findings. This is not a security audit or mainnet readiness claim. |

For a future public sale, record the **payment** transaction hash, order ID, merchant payout, event fee and receipt key alongside the deployment evidence. Do not substitute a faucet transfer, gas top-up or contract creation for that sale.
