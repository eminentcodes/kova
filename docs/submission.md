# Kova

**Tagline:** Naira on the bill. Dollars in the till.

**Short description:** Kova lets shops price in naira and take digital dollars by QR code or WhatsApp link. The cashier gets a signed receipt, not a customer’s screenshot.

## The problem we are solving

Sub-Saharan Africa received [more than $205 billion in on-chain crypto transfers](https://www.chainalysis.com/blog/subsaharan-africa-crypto-adoption-2025/) from July 2024 through June 2025, according to Chainalysis. Its [report for July 2023 through June 2024](https://www.chainalysis.com/blog/subsaharan-africa-crypto-adoption-2024/) put stablecoins at about 43% of the region’s crypto transaction volume. Those figures include exchange activity; they don’t measure what people spent in shops. At the counter, three problems remain.

**Enough for the bill, but not the fee.** A parent with 50 tUSD8 in their wallet can afford a 10 tUSD8 purchase. But an ordinary transfer on Aevum still won’t go through without [a second token, tQDAY](operations.md#network-and-funds), to pay the network fee.

**Whose wallet is behind the code?** A [swapped QR sticker](https://consumer.ftc.gov/consumer-alerts/2023/12/scammers-hide-harmful-links-qr-codes-steal-your-information) can send the buyer to the wrong place. Copying an address carries a different risk: [researchers studying Ethereum and BNB Smart Chain](https://www.usenix.org/conference/usenixsecurity25/presentation/tsuchiya) traced at least $83.8 million in losses to 6,633 incidents involving lookalike addresses over two years.

**A screenshot isn’t a receipt.** Lagos shopkeeper Chineye Okoro [told *PUNCH*](https://punchng.com/how-fake-alerts-network-glitches-undermine-digital-trust-in-lagos-markets/) that a credit alert appeared on her own phone, so she handed over ₦57,000 in goods. Her bank found no deposit. She said the loss was nearly a week’s profit. [Kuda’s advice to sellers](https://help.kuda.com/en/articles/8943221-protect-yourself-from-fake-transaction-alerts) is to check their own balance rather than trust the buyer’s screen.

## How it works

Suppose a Lagos tailor charges ₦15,000 for a school uniform. Once a Kova operator verifies the shop’s payout wallet, the tailor can enter that naira price and issue one bill. The aunt collecting the uniform can scan it at the counter. Her sister at work can open the same bill from WhatsApp and pay instead. The buyer sees the verified shop name and the exact amount in tUSD8, Aevum’s test dollar, before signing for that order. There’s no wallet address to copy.

Kova’s treasury-funded relayer pays the network fee in tQDAY. If it can’t cover the fee, checkout stops rather than asking the buyer to find another token. Once the contract sends the net tUSD8 to the shop’s wallet and records the sale, **Bill paid** appears on the tailor’s own screen. That’s when the uniform can go home. At closing time, the signed receipt shows what the buyer paid, the fee and what the tailor kept. Either party can check a saved copy; changing the amount makes its signature fail.

## Key features

- **Confirmation of Payee:** a registered handle points to the operator-verified payout wallet. A name printed beside a QR code is not the verification.
- **One bill, two ways to pay:** the QR and shareable link open the same order. Opening the link transfers nothing; the buyer authorizes an exact amount.
- **Gas sponsorship:** the buyer needs tUSD8, not tQDAY. The shop’s default 0.5% fee and the gas paid by the relayer are separate amounts.
- **Receipts for the till:** order lookup, signed JSON download, verification of saved copies and CSV export of recent confirmed payments.

## Sponsor stack and integrations

| Stack or integration | What Kova uses it for |
| --- | --- |
| **QDay Aevum** | Core platform for the [Aevum Builder Challenge](https://github.com/qday-io/aevum-starter-kit). Kova’s Confirmation of Payee implementation uses `KovaRegistry` for payees and `KovaCheckout` for settlement on chain `44005`. Its tUSD8 token is the payment asset; tQDAY pays network gas. The [deployment manifest](../deployments/aevum.json) identifies both contracts. |
| **Web app** | Next.js App Router, React, TypeScript and Tailwind CSS power the merchant and customer screens. Node.js route handlers issue quotes, relay authorized payments and sign receipts. Vercel is a configured hosting target, not the settlement network. |
| **Contracts and wallets** | Solidity 0.8.24 and OpenZeppelin implement settlement. viem reads chain state, verifies EIP-712 typed signatures and submits the buyer’s EIP-3009 authorization. The buyer uses a compatible injected EVM wallet. |
| **Rates and sharing** | ExchangeRate-API supplies the USD/NGN reference; Kova won’t issue a bill against a stale rate. The `qrcode` library encodes the bill URL. WhatsApp and SMS carry an ordinary link, not money; neither requires a messaging API integration. |
| **Receipt signing** | Noble’s SHA-256 and ML-DSA-65 implementations produce a tamper-evident, post-quantum signature over the receipt derived from the sale event. This protects the receipt, not the buyer’s EVM wallet. |

## What the demo proves

In the recorded ₦15,000 sale the buyer authorized **10.893402 tUSD8**. The shop received **10.838935**, the treasury received **0.054467**, and the buyer spent **zero native gas**. The [saved receipt and settlement event](../demo/README.md#verify-the-sale) can be checked offline. An edited receipt fails that same check.

The two contracts are [deployed on public Aevum](../PROOFS.md#public-aevum-deployment); the filmed payment used disposable wallets on local Anvil. Kova quotes in naira but settles in **test tUSD8**. It does not offer naira bank withdrawals, production USDT collection or personal remittances.
