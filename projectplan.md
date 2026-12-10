# Kova Pay: Project Plan

**Historical design.** The current merchant product issues bills by link or QR. The treasury funds checkout gas; new personal transfers are retired. New deployments need the registry and checkout only. See [current implementation](README.md) for operational instructions.

**Event:** Aevum Builder Challenge #1, hosted by QDay  
**Deadline:** 11 December 2026, 08:00 UTC (09:00 Lagos)  
**Build window:** 16 November to 11 December 2026. We have 6 days left.  
**Primary track:** Confirmation of Payee  
**Secondary angle:** Decentralized Payments  
**Status:** Draft v1, 5 December 2026  
**Working repo:** this checkout. Product name: Kova Pay.  
**Technical design:** [docs/architecture.md](docs/architecture.md)

---

## 1. Project overview

### 1.1 The pitch

Kova is a stablecoin payment app for small merchants and families in Nigeria. A merchant types a bill in naira, shows a QR code, and the customer pays in tUSD8 without buying gas. A sender can also create a claim link and share it on WhatsApp; the recipient claims dollars without gas. Every merchant payment resolves the payee from an on-chain registry before the customer signs, then produces a receipt sealed with ML-DSA-65 and anchored to the on-chain transaction.

The product promise is simple: scan, verify, pay, receipt. No second token for gas. No copy-pasting a 0x address at the counter. No trusting a screenshot.

### 1.2 What we are actually building

Two payment flows share one settlement core:

1. **Merchant point of sale.** A verified merchant creates a bill in NGN, Kova quotes the tUSD8 amount, and the customer pays from a browser wallet. A relayer submits the payment, so the customer needs zero tQDAY.
2. **Link drop.** A sender locks tUSD8 in an escrow contract and shares a claim link. The recipient signs a claim intent and a relayer submits it. The recipient needs zero tQDAY. Unclaimed drops can be refunded after expiry.

Around those flows we add the trust layer that makes Kova different:

- A merchant registry with human-readable handles and an admin-verified flag.
- A signed order quote, so neither the QR nor the relayer can swap the merchant or amount.
- A post-quantum receipt seal over a canonical receipt, verifiable in the browser.
- A merchant dashboard that reads payments from the chain instead of trusting screenshots.

### 1.3 The problem

The brief cites over $205 billion a year in digital-asset flows across emerging markets, with stablecoins at 43% of volume, and $83.8 million lost to address spoofing. Those numbers need a primary source before Demo Day. Until we find it, say "the brief cites" rather than presenting them as our own research.

The practical problem is narrower and easier to demonstrate:

- A customer can hold $50 in tUSD8 and still fail at the counter because they have no tQDAY for gas. The money is not spendable.
- A printed QR sticker can be replaced. A customer who scans it has no reliable way to know who will receive the money.
- A merchant who accepts a screenshot as proof can be shown an edited image. The shop has no clean, verifiable receipt for accounting.

Kova removes the second token from the customer path, resolves the merchant from a registry before payment, and gives both sides a receipt that can be checked against the chain.

### 1.4 Who it is for

- **Lagos retailers and service businesses** that want to accept digital dollars at the counter without teaching staff about gas.
- **Cross-border freelancers** who bill international clients and want fast USD settlement with a clean receipt.
- **Diaspora senders** who want a WhatsApp-friendly way to send money home without a multi-day bank transfer.
- **Recipients without gas** who need to claim money sent to them, even if their wallet holds only tUSD8.

### 1.5 Why Aevum

Aevum is EVM-compatible, so Foundry, viem, wagmi and MetaMask work without a custom toolchain. The testnet has the pieces this product needs: a USDC-style tUSD8 token with EIP-3009 signed transfers, a faucet, an explorer, and a public starter kit with a working gasless checkout pattern.

One constraint matters: QDay does not officially support an ERC-4337 bundler or paymaster for this challenge. The starter kit recommends EIP-3009 plus a relayer. Kova should use that pattern and describe it accurately. "Gasless" means Kova sponsors the network fee; it does not mean the network has no fee.

The QDay post-quantum SDK is written in Go. That supports the receipt story, but the web app cannot import it directly. The plan uses `@noble/post-quantum` for the JavaScript signer and verifier, then optionally cross-checks a receipt with the Go SDK if time allows.

### 1.6 Business model

- **Merchant POS:** 0.5% fee on settled payments, taken by the checkout contract. The merchant receives the rest in the same transaction.
- **Link drops:** free. This is the acquisition loop. Every link introduces a recipient to Kova.
- **Pro tier, later:** multi-branch accounts, staff cashier accounts, tax exports, inventory, payroll.

For the hackathon, the fee is real on testnet. It is small enough to demonstrate without distorting the payment flow.

### 1.7 What makes it different

Most stablecoin checkout demos stop at "connect wallet and send token." Kova adds three things that judges can see in one session:

- **Payee verification before money moves.** The customer sees the registered business name and handle, not a raw address. The contract checks the same registry.
- **A gasless claim link with refunds.** The recipient can claim without holding gas, and the sender can recover an expired drop.
- **A receipt that survives tampering.** The receipt is signed with ML-DSA-65 and tied to a real Aevum transaction. Editing one field breaks verification.

The combination is the submission. The individual pieces exist elsewhere; the end-to-end merchant-to-customer trust flow is the original part.

### 1.8 What Kova is not

Kova is not a bank, a custodial wallet, or a fiat on-ramp. It does not issue a token, promise a return, or handle real money in this challenge. It runs on Aevum testnet with test tokens. It is not audited. Do not imply otherwise in the demo or README.

---

## 2. Hackathon fit

### 2.1 Event facts

| Item | Detail |
| --- | --- |
| Prize pool | $1,500 USDT: $800 first, $500 second, $200 third |
| Build period | 16 November to 11 December 2026 |
| Submission deadline | 11 December 2026, 08:00 UTC |
| Demo Day | 15 December 2026, top 5 present live |
| Network | QDay Aevum Testnet, chain ID `44005` |
| RPC | `https://rpc-test.qday.info` |
| Explorer | `https://explorer-test.qday.info` |
| Gas token | tQDAY, 18 decimals |
| Settlement token | tUSD8, 6 decimals, `0x456569838f1d43009A91ebA4263147Afd7233483` |
| EVM version | Shanghai, no Cancun opcodes |
| Required deliverables | Open-source repo, Aevum integration, live demo, documentation |
| Registration | DoraHacks, open now: https://dorahacks.io/hackathon/qday/detail |
| Starter kit | https://github.com/qday-io/aevum-starter-kit |

### 2.2 Rubric mapping

| Criterion | Points | How Kova earns them |
| --- | --- | --- |
| User experience and presentation | 15 | Mobile-first POS and claim pages, verified badge, one-tap payment, clear fee line, printable receipt |
| Clear demo | 10 | A 4-minute script with two complete flows, live testnet transactions, and a tamper test |
| Documentation | 10 | README, architecture, contract addresses, setup, threat model, demo script, tx hashes |
| Innovation and originality | 20 | Gasless link drop plus payee registry plus PQC-sealed receipt in one flow |
| Technical quality and integration | 15 | Real tUSD8 settlement, EIP-3009 relayer, Foundry tests, deployed contracts, chunked event reads |
| Real-world utility | 15 | Nigeria SME checkout and diaspora remittance use case, 0.5% merchant fee, free P2P |
| Safety and trust | 15 | Replay protection, quote signatures, expiry and refunds, rate limits, receipt verification |

### 2.3 Track choice

Submit to **Confirmation of Payee**. It is the clearest match for the verified merchant badge and the receipt. Mention the link drop as the second flow, not as a separate product. If the form allows a second track, add **Decentralized Payments**.

### 2.4 Submission requirements

The challenge asks for one working payment flow. Kova will ship two. The submission package must include:

- Public GitHub repository with an MIT or Apache 2.0 license.
- Evidence of Aevum usage: contract addresses, explorer links, transaction hashes.
- A live URL or a packaged demo that runs.
- Documentation covering the problem, architecture, workflows, and technologies.
- A short demo video. The top 5 present live on 15 December.
---

## 3. Scope

### 3.1 MVP, must ship

- Merchant registration with a unique handle and payout address.
- Admin verification flag for merchants.
- POS screen: enter NGN, get a signed USD quote, show a QR code.
- Customer pay page: resolve merchant, show verified badge, show amount and fee, connect wallet, sign EIP-3009 authorization.
- Relayer route that validates the order and submits `payWithAuthorization`.
- 0.5% fee split in the checkout contract.
- On-chain `PaymentReceived` event used as the source of truth.
- Receipt page with canonical receipt JSON, ML-DSA-65 signature, on-chain verification, and a tamper test.
- Link drop create, claim, and refund with gasless relayer submission.
- WhatsApp, Telegram, SMS, copy-link, and Web Share actions.
- Merchant dashboard with recent payments and receipt links.
- Live deployment on Vercel plus Aevum testnet contracts.
- README, architecture notes, demo script, and submission text.

### 3.2 Stretch, only after MVP passes

- CSV export for accounting.
- Merchant session keys, so each merchant signs its own order quotes.
- Cross-verification of the PQC receipt with QDay's Go SDK.
- PDF receipt download.
- Multi-currency quote display.
- Staff cashier accounts.
- Email or SMS receipt delivery.
- A public activity feed with chunked `eth_getLogs`.
- A seeded expired link drop for the refund demo.

### 3.3 Not in scope

- Real fiat on-ramp or off-ramp.
- Mainnet deployment.
- KYB or KYC integration.
- Custody of user funds beyond the link-drop escrow.
- Native iOS or Android app.
- Inventory, payroll, invoicing, or lending.
- Card processing or chargebacks.
- Dispute resolution.

### 3.4 Solo cut line

If one person builds this, ship the POS flow, the receipt, and the link drop. Keep the PQC seal because it is a differentiator. Cut the dashboard charts, CSV export, session keys, PDF, and Go SDK cross-check. A smaller product that works end to end beats a broad product with dead buttons.

---

## 4. User journeys

### 4.1 Merchant onboarding

1. Merchant connects a wallet.
2. Merchant claims a handle, enters the business name and payout address.
3. Kova checks the handle format and availability.
4. Merchant submits the registration transaction. This is the one place a merchant pays gas; the customer and recipient paths stay gasless.
5. Kova admin marks the merchant verified after a manual check.
6. The merchant sees a verified badge on the dashboard and on every customer payment page.

For the demo, seed three merchants: Lagos Artisan Coffee, Ada's Studio, and Mushin Fresh Foods. Verify all three before recording.

### 4.2 POS checkout

1. Merchant opens the POS screen and enters `15000` NGN.
2. The app requests a quote. The server returns `10.000000` tUSD8, the rate, a quote ID, an expiry, and an EIP-712 signature.
3. The POS displays the USD amount, the 0.5% fee, the merchant net, and a QR code.
4. The QR points to `/pay/<orderId>`. It contains no private data.
5. The merchant screen polls the order status and switches to "Paid" when the event is indexed.
6. The receipt is available to both sides.

### 4.3 Customer payment

1. Customer scans the QR and opens the pay page.
2. The app fetches the order, verifies the quote signature against Kova's published quote signer, and resolves the merchant handle from `KovaRegistry`.
3. The page shows the registered business name, handle, payout address, USD amount, NGN amount, fee, and expiry.
4. If the merchant is not verified, the page shows an amber warning. The contract refuses unverified merchants for POS payments.
5. Customer connects a wallet that holds tUSD8 and zero tQDAY.
6. Customer taps "Approve and pay." The wallet signs an EIP-3009 `ReceiveWithAuthorization`; it does not send a transaction.
7. The app posts the signature to the relayer. The relayer simulates, submits, and returns the tx hash.
8. Both sides get a receipt link.

### 4.4 Link drop

1. Sender enters `20.00` tUSD8, an optional note, and an expiry.
2. Sender signs an EIP-3009 authorization to the escrow contract. The relayer submits `createWithAuthorization`.
3. The app returns `https://<app>/claim/<dropId>#<secret>`. The secret stays in the URL fragment, so it does not appear in server logs or referrer headers.
4. Sender shares the link through WhatsApp, Telegram, SMS, the native share sheet, or copy.
5. Recipient opens the link, sees the amount, sender, and expiry, connects a wallet, and signs a claim intent. No gas.
6. Relayer submits `claimWithSignature`. The full amount goes to the recipient. Kova takes no fee.
7. If the drop expires unclaimed, the sender taps "Reclaim" and the contract returns the funds.

### 4.5 Receipt verification

1. Receipt page fetches the on-chain `PaymentReceived` event by tx hash.
2. The server rebuilds the canonical receipt from the event and merchant metadata. It does not trust the database for amounts.
3. The server hashes the canonical JSON and signs the hash with ML-DSA-65.
4. The page shows two checks: "Payment confirmed on Aevum" and "PQC seal valid."
5. The verifier recomputes the hash, verifies the signature with the published public key, and compares every field to the chain event.
6. A "Try to tamper" button changes the displayed amount in memory. Both checks fail. This is the demo moment that proves the receipt is not a screenshot.

---

## 5. Architecture summary

The full contract design, sequences, data model, API surface, and tech stack live in [docs/architecture.md](docs/architecture.md).

```mermaid
flowchart LR
  POS[Merchant POS] -->|create order| API[Next.js API]
  API --> DB[(Supabase Postgres)]
  API --> QS[Quote signer]
  QS -->|EIP-712 quote| POS
  POS -->|QR /pay/orderId| PAY[Customer pay page]
  PAY -->|fetch order + quote| API
  PAY -->|resolve handle| REG[KovaRegistry]
  PAY -->|EIP-3009 signature| REL[Relayer]
  REL -->|payWithAuthorization| CHK[KovaCheckout]
  CHK -->|0.5 percent fee| TRE[Kova treasury]
  CHK -->|net amount| MER[Merchant payout]
  CHK -->|PaymentReceived| AEV[(Aevum testnet)]
  API -->|read event| AEV
  API -->|ML-DSA-65 sign| PQC[Receipt signer]
  PQC -->|receipt + signature| PAY
```

Three contracts carry the product:

- `KovaRegistry`: handles, payout addresses, verification flags.
- `KovaCheckout`: signed order quotes, EIP-3009 settlement, 0.5% fee split, replay protection.
- `KovaLinkDrop`: escrow, secret hash, recipient-signed claims, expiry, refunds.

The relayer is the gas sponsor. It only submits calls to those three contracts, validates every order against the signed quote, simulates before sending, and rate limits per IP and per wallet. The PQC signer only signs receipts rebuilt from chain events. The database is an index; the chain is the source of truth.
---

## 6. Build plan

Assumption: one to three builders. If two, split contracts and relayer from frontend and demo. If solo, follow the cut line in section 3.4.

| Date | Focus | Exit criteria |
| --- | --- | --- |
| Sat 5 Dec | Foundation | Repo scaffolded from the starter kit, contracts compile, testnet deploy works, three wallets funded, chain config verified |
| Sun 6 Dec | Registry and POS | `KovaRegistry` deployed, merchant onboarding works, POS creates a signed quote and renders a QR |
| Mon 7 Dec | Gasless checkout | Customer pay page resolves merchant, EIP-3009 signature works, relayer submits, 0.5% fee split lands, receipt event emitted |
| Tue 8 Dec | Link drop | Create, claim with recipient signature, refund after expiry, share links work, no plaintext secret stored |
| Wed 9 Dec | Receipt and dashboard | PQC receipt signs and verifies, tamper test fails correctly, dashboard reads events, activity feed works |
| Thu 10 Dec | Polish and freeze | Mobile pass, Playwright happy path, deployed app, README and docs, demo video recorded, feature freeze at 18:00 UTC |
| Fri 11 Dec | Submit | Submission text and links checked, submit by 06:00 UTC, deadline 08:00 UTC |

Hard rule: no new features after Thursday 18:00 UTC. Fix only what blocks the demo or the submission.

Immediate next steps, next 90 minutes:

1. Register on DoraHacks if the team has not already. Submissions close 11 December at 08:00 UTC.
2. Claim tQDAY and tUSD8 for three wallets: merchant, customer with zero gas, recipient with zero gas.
3. Scaffold the repo from `qday-io/aevum-starter-kit` and keep its license notices.
4. Deploy a minimal `KovaRegistry` and `KovaCheckout` to Aevum testnet.
5. Generate the quote signer key and the ML-DSA-65 key pair.
6. Build the POS screen and the pay page before touching the dashboard.

---

## 7. Demo script

Target length: 4 minutes. Record a backup video on Thursday.

**0:00 to 0:25, the problem**

Show a wallet with 10 tUSD8 and 0 tQDAY. "This customer has dollars. They still cannot buy coffee, because the network wants a second token for gas. That is the two-token gas trap."

**0:25 to 1:00, merchant POS**

Open Lagos Artisan Coffee. Enter 15,000 NGN. Show 10.00 tUSD8, the 0.05 fee, and the 9.95 merchant net. Show the QR.

**1:00 to 2:00, verified payment**

Scan with the phone. Show the green verified badge, business name, handle, payout, amount, and fee. Connect the zero-gas wallet. Tap approve and pay. Show the pending state, then the tx hash. Open the explorer. Show the payment event.

**2:00 to 2:40, receipt**

Open the receipt. Show the on-chain proof and the PQC seal. Tap "Try to tamper." Change the amount. Show both checks fail. Restore it. Show both pass. "A screenshot can be edited. This receipt cannot."

**2:40 to 3:30, link drop**

Create a 20.00 tUSD8 link. Share it to WhatsApp. Open it in an incognito window as the recipient. Connect a wallet with zero gas. Sign the claim. Show the full 20.00 arrive. Then show a seeded expired drop and reclaim it as the sender.

**3:30 to 4:00, close**

Show the dashboard total and the 0.5% fee. "Kova takes 0.5% from merchants, keeps link drops free, and turns every WhatsApp transfer into a new user. The next step is a pilot with 10 Lagos merchants on QDay mainnet."

Do not read the slides. Do not show a local fork during the live demo unless the network fails. If it fails, play the backup video and show the testnet tx hashes.

---

## 8. Safety and threat model

| Risk | Mitigation |
| --- | --- |
| QR sticker swap | Resolve merchant from the registry, show the business name, and bind the merchant in the signed quote |
| Wrong address paste | Primary flow uses handles and QR codes; link drops remove the need to paste a merchant address |
| Replay | EIP-3009 nonce bound to the order or drop; contract marks each order and drop as used |
| Edited payment screenshot | On-chain event plus ML-DSA-65 receipt; verify both on the receipt page |
| Relayer redirects funds | Signed order quote checked by the contract and the pay page |
| Relayer abuse | Allowlist calls, validate amount and expiry, simulate first, rate limit, daily cap |
| Link-drop front-running | Recipient signs the claim intent; contract verifies the recipient |
| Expired link | Sender-only refund after expiry |
| Relayer key leak | Hot wallet with limited balance, separate from treasury and PQC keys |
| PQC key leak | Server-only secret, key ID in receipts, rotation plan, never commit the private key |
| Database tampering | Rebuild receipts from chain events; database is only an index |
| FX manipulation | Short-lived signed quote, fixed demo rate, clear label, production oracle later |
| Phishing merchant | Verified flag, full business name, payout address, amber warning for unverified |
| Testnet confusion | Persistent "Testnet, no real money" label in the header and footer |
| Faucet shortage | Fund three wallets early; keep a local fork for rehearsals, not for the final proof |
| Browser wallet failure | Support MetaMask and Rabby; keep a second browser profile; record a backup video |

What we will not claim:

- Not audited.
- Not mainnet-ready.
- Not a bank or custodial service.
- Not quantum-proof settlement. The PQC seal protects receipt integrity.
- Not real money. Test tokens only.

---

## 9. Risks

| Risk | Likelihood | Impact | Response |
| --- | --- | --- | --- |
| Six days is not enough for two flows | Medium | High | Build POS first, freeze features Thursday, cut stretch before cutting quality |
| PQC browser verification is slow or awkward | Medium | Medium | Verify server-side as a fallback, keep the browser check for the demo |
| Relayer runs out of tQDAY | Medium | High | Monitor balance, keep two funded relayer wallets, show a standard-payment fallback |
| Faucet limits block testing | High | Medium | Claim early, use the local fork for iteration, reserve testnet wallets for the final demo |
| Serverless rate limits reset | Medium | Medium | Use Upstash Redis; in-memory only for local |
| Contract bug loses test funds | Low | High | Foundry unit and fork tests, small contracts, pause switch, no upgradeable proxy |
| QR scan fails on camera | Medium | Medium | Provide an "Open pay page" link and a short code fallback |
| Demo network stalls | Medium | High | Backup video, pre-signed transactions, explorer links ready |
| Scope creep from dashboard ideas | High | High | Dashboard is read-only until the two payment flows pass |
| Judges cannot reproduce the setup | Medium | Medium | README with exact commands, env sample, contract addresses, tx hashes |
| Team time zones or availability | Medium | Medium | Async handoff notes, one owner per area, daily 15-minute check-in |

---

## 10. Definition of done

The submission is ready when all of these are true:

- Public GitHub repo with MIT license and third-party notices.
- `KovaRegistry`, `KovaCheckout`, and `KovaLinkDrop` deployed on Aevum testnet, with explorer links.
- At least five real testnet transactions: merchant registration, gasless checkout, link-drop create, link-drop claim, refund.
- Customer wallet in the demo holds zero tQDAY before the checkout and still pays.
- Recipient wallet in the demo holds zero tQDAY before the claim and still receives the full amount.
- 0.5% fee visible in the contract event and the receipt.
- Verified merchant badge resolves from the registry, not from QR text.
- PQC receipt verifies for a valid receipt and fails for a tampered one.
- Link-drop secret stays in the URL fragment and never appears in server logs.
- Expired link can be refunded by the sender.
- Dashboard reads payments from chain events.
- Mobile layout usable at 390px width.
- Foundry tests pass; Shanghai opcode check passes; typecheck passes.
- Live URL works in a fresh browser profile.
- Demo video is under 5 minutes and shows the testnet transactions.
- README covers problem, architecture, setup, demo, contract addresses, and limitations.
- Submission form complete, with the repo link, live URL, video, and tx hashes.
- Submit by 06:00 UTC on 11 December, two hours before the deadline.

---

## 11. Post-hackathon roadmap

**First 30 days**

- Pilot with 5 to 10 Lagos merchants.
- Add merchant session keys so each business signs its own quotes.
- Add CSV and tax exports.
- Run a small security review on the contracts and relayer.
- Publish a public receipt verifier with key rotation.

**Q1 2027**

- QDay mainnet deployment when the payment network and stablecoin go live.
- Licensed FX partner and a real quote service.
- Merchant KYB and risk controls.
- Custody and key management review.
- SMS and WhatsApp notification delivery.
- Staff cashier accounts and multi-branch support.

**Later**

- Payroll and invoice templates.
- Recurring payments.
- Off-ramp partnerships.
- Agent-assisted checkout for small shops.
- A public API for online sellers.

The business stays simple: 0.5% on merchant settlements, free peer-to-peer link drops, paid pro features for businesses that need controls and exports.

---

## 12. Assumptions and open decisions

Assumptions:

- Team size is one to three builders.
- The demo runs on Aevum testnet only.
- The customer and recipient use browser wallets on mobile or desktop.
- The quote rate is a fixed demo rate.
- Merchant verification is a manual admin action for the hackathon.
- The product name is Kova Pay; the repo may stay named `Aevum` or be renamed `kova-pay` before submission.

Decisions to confirm before build:

1. Deploy target: Vercel plus Supabase is the default. A Docker image on Railway is the fallback if serverless state becomes a problem.
2. PQC library: `@noble/post-quantum` is the default. A Go microservice using QDay's SDK is the stretch cross-check.
3. Link-drop claim: recipient-signed claim is the primary path. Address-only claim is a labeled fallback.
4. Merchant onboarding gas: merchant pays one testnet transaction. Customer and recipient stay gasless.
5. FX source: fixed demo rate with a signed quote. No live oracle in the MVP.
6. Brand: use Kova Pay in the UI and Kova in code and contract names.

If the team has fewer than 6 hours a day, cut the dashboard and CSV on day one. Keep the two payment flows, the verified badge, the receipt, and the demo. That is the submission.
