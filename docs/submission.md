# Kova

**Tagline:** Naira on the bill. Dollars in the till.

**Short description:** Kova turns a naira price into a QR code or payment link. Customers pay in test dollars, and the shop knows the money arrived before the goods leave the counter.

## The problem

Picture a Lagos tailor with a school uniform ready for pickup. The child’s aunt is at the counter. Her mum is at work and sends a screenshot for ₦15,000. The name and amount look right. Should the tailor hand over the uniform?

That family is an illustration. The loss Lagos shopkeeper Chineye Okoro [described to *PUNCH*](https://punchng.com/how-fake-alerts-network-glitches-undermine-digital-trust-in-lagos-markets/) was real: a credit alert on her own phone persuaded her to hand over ₦57,000 in goods. Her bank found no deposit. She said the loss was nearly a week’s profit.

Switching to digital dollars doesn’t settle the question by itself. A genuine transfer can reach the wrong wallet if someone swaps a QR sticker. A buyer can also have 50 tUSD8, owe just 10, and still be unable to send it because the network charges its fee in another token. Kova gives the buyer a shop name to check and the seller a payment record they can trust without asking to see anyone’s phone.

## How it works

1. The tailor registers a business name, handle and payout wallet in **Profile**. A Kova operator verifies the shop. The cashier then enters the price in naira. Kova uses a published USD/NGN rate to quote a fixed tUSD8 amount for five minutes and shows the fee and what the shop will keep.
2. The aunt can scan the QR at the counter, or the parent can open the same bill from WhatsApp or a text. No one copies a wallet address. The payer checks the shop’s name and amount, then authorizes that bill in a compatible wallet holding tUSD8. The relative collecting the uniform doesn’t need a wallet.
3. A treasury-funded relayer pays the network fee in tQDAY. The checkout contract rechecks the merchant, settles the order once, and sends the net tUSD8 directly to the shop’s wallet. If the relayer cannot cover gas, checkout stops. It doesn’t pass the cost to the buyer.
4. **Bill paid** appears on the tailor’s own screen. At closing time, the cashier can look up the receipt by order ID, see the fee and net proceeds, or export recent activity. Both parties can verify a saved receipt; changing its amount breaks the signature without changing the original sale.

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
