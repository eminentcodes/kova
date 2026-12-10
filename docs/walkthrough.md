# Walk through a sale with Kova

Kova lets a shop send a bill, not send money. A buyer who opens the shop's link sees what they owe and chooses whether to pay. In this build the shop prices the bill in naira, the buyer pays in test tUSD8, and the shop receives tUSD8 in its wallet. There is no USDT collection or naira bank withdrawal yet.

## Before the first sale

The operator deploys the business verification and checkout contracts, configures the signing keys, and funds a relayer wallet with tQDAY from the treasury. That wallet submits customer payments and pays the network fee. If Home says **Awaiting deployment**, the app can open, but it can't issue payable bills. See the [testnet operator guide](operations.md).

## From storefront to receipt

1. **The owner sets up the shop.** Open the website, choose **Open app**, then **Profile → Set up profile**. Connect the wallet that should receive sales, such as Rabby on Aevum. Enter the business name and a unique handle and sign the registration. The owner needs a little tQDAY for this one-time transaction. Registration is not approval: a Kova operator must verify the business. Use **Refresh profile** to check its status.

2. **The cashier prepares a bill.** In **Checkout**, choose the verified handle and enter the price in naira. Kova uses a published USD/NGN reference rate to quote the amount in tUSD8. Review the customer's total, the merchant fee and the net payout. A quote lasts five minutes. If Kova can't get a usable rate or sponsor the payment, it won't issue the bill.

3. **The merchant shares checkout.** Select **Get payment link and QR**. Show the QR to someone standing at the counter, or choose **Share payment link** for a remote order. Both open the same bill for the same shop. Creating or opening the link doesn't move any money.

4. **The customer approves the amount.** On their own device, the buyer checks the business name, handle, payout address and total. They connect a wallet holding enough test tUSD8 and choose **Approve and pay**. Their signature authorizes this bill, not unlimited spending. They don't need a merchant profile or any tQDAY. If the sponsor can't cover gas, checkout stops rather than asking the buyer to fund it.

5. **The shop confirms the sale.** The relayer submits the signed payment. At the default 0.5% merchant fee, a 10 tUSD8 bill costs the buyer exactly 10 tUSD8: 9.95 goes to the shop's payout wallet and 0.05 to the treasury. The relayer pays network gas separately in tQDAY. Wait for **Bill paid** on the shop's own screen before handing over the order. A wallet prompt or a screenshot isn't confirmation. An expired, unpaid bill needs a fresh quote; a paid bill can't be paid twice.

6. **Either party can check the receipt.** Open the payment receipt after confirmation or find it later in **Receipts** using the order ID or transaction hash. **Save signed JSON** downloads a copy. Paste that copy into **Verify a saved receipt** to check Kova's signature. Editing the amount breaks the seal. The receipt also links to the underlying transaction.

7. **The shop reconciles its books.** In **Activity**, choose the shop's handle to see recent confirmed sales and export the displayed rows as CSV. This view covers up to 20 sales from the last 5,000 blocks, not the shop's lifetime balance. The actual proceeds are already in the payout wallet; there is no second withdrawal inside Kova.

The old personal-transfer feature is separate from checkout. Kova no longer creates those links. On their original configured deployment, a recipient can still claim an outstanding transfer before it expires. After expiry, only the sender can reclaim an unclaimed transfer.
