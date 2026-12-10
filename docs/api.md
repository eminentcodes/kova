# Kova Core API

This is the contract between the payment core and any client UI. The UI does
not need to know how the relayer works; it needs to build one authorization
signature per flow and read the returned transaction.

## Chain constants

| Item | Value |
| --- | --- |
| Network | QDay Aevum Testnet |
| Chain ID | `44005` |
| RPC | `https://rpc-test.qday.info` |
| Explorer | `https://explorer-test.qday.info` |
| Settlement token | tUSD8, 6 decimals |
| Token address | `0x456569838f1d43009A91ebA4263147Afd7233483` |
| Token EIP-712 domain | name `tUSD8`, version `2` |
| Merchant fee | 50 bps (0.5%) |

All amounts in requests and responses are **integer strings in tUSD8 base
units** unless the field says `amountNgn`. `10.00 tUSD8` is `"10000000"`.
Never send JavaScript numbers for token amounts.

The browser wallet signs typed data. It never sends a transaction for checkout
or claims. Kova's relayer submits the transaction and pays tQDAY.

## Error shape

```json
{ "error": "This merchant is not verified." }
```

Common status codes:

- `400` malformed input or invalid signature.
- `402` the payer/sender does not hold enough tUSD8.
- `403` invalid authorization or unverified merchant.
- `404` unknown merchant, order, or link drop.
- `409` already paid, already claimed, already refunded, or duplicate in flight.
- `410` link drop expired.
- `429` rate limited.
- `500` relay or chain failure. The message is safe to show.
- `503` contracts are not deployed or the relayer key is missing.

---

## Merchant lookup

### `GET /api/merchants/:handle`

Resolve a handle before showing a payment screen. This is the Confirmation of
Payee source for the UI.

```json
{
  "merchant": {
    "owner": "0x...",
    "payout": "0x...",
    "handle": "lagoscoffee",
    "name": "Lagos Artisan Coffee Ltd",
    "metadataURI": "https://kova.example/merchant/lagoscoffee",
    "verified": true
  },
  "handleHash": "0x...",
  "registry": "0x...",
  "chainId": 44005,
  "verified": true
}
```

The `payout` address is the address the checkout contract will pay. A client
must display `name`, `handle`, and the verified state from this response, not
from QR text.

---

## Merchant checkout

### 1. `POST /api/quote`

Request:

```json
{ "handle": "lagoscoffee", "amountNgn": 15000 }
```

Response (abridged):

```json
{
  "quote": {
    "orderId": "0x...",
    "merchant": "0x...",
    "amount": "10000000",
    "expiresAt": "1765100000",
    "fxQuoteHash": "0x..."
  },
  "quoteSignature": "0x...",
  "fx": {
    "quoteId": "q_...",
    "ngn": "15000.00",
    "rate": "1500.00",
    "usd": "10.000000",
    "quotedAt": "2026-12-07T...",
    "expiresAt": "2026-12-07T...",
    "source": "ExchangeRate-API",
    "observedAt": "2026-12-08T00:02:00.000Z"
  },
  "merchant": { "handle": "lagoscoffee", "name": "Lagos Artisan Coffee Ltd", "payout": "0x...", "verified": true, "owner": "0x...", "metadataURI": "..." },
  "chainId": 44005,
  "checkout": "0x...",
  "quoteSigner": "0x...",
  "feeBps": 50
}
```

Show `fx.usd`, the 0.5% fee, the merchant net, and the countdown to
`quote.expiresAt`. Verify `quoteSignature` with `quoteSigner` and
`checkout` before showing a pay button. The contract checks the same signature.

### 2. Customer signs EIP-3009

The customer wallet signs this typed data. Do not submit a transaction.

```json
{
  "domain": {
    "name": "tUSD8",
    "version": "2",
    "chainId": 44005,
    "verifyingContract": "0x456569838f1d43009A91ebA4263147Afd7233483"
  },
  "types": {
    "ReceiveWithAuthorization": [
      { "name": "from", "type": "address" },
      { "name": "to", "type": "address" },
      { "name": "value", "type": "uint256" },
      { "name": "validAfter", "type": "uint256" },
      { "name": "validBefore", "type": "uint256" },
      { "name": "nonce", "type": "bytes32" }
    ]
  },
  "primaryType": "ReceiveWithAuthorization",
  "message": {
    "from": "0xCustomer",
    "to": "0xCheckout",
    "value": "10000000",
    "validAfter": "0",
    "validBefore": "1765100600",
    "nonce": "0xOrderNonce"
  }
}
```

`nonce = keccak256(abi.encode(checkoutAddress, orderId))`. The helper is
`orderNonce(orderId, checkout)` in `lib/quote.ts`. `validBefore` must be at
most one hour ahead when the relayer executes.

### 3. `POST /api/relay/pay`

Split the wallet signature into `v`, `r`, `s` with `parseSignature`.

```json
{
  "quote": { "orderId": "0x...", "merchant": "0x...", "amount": "10000000", "expiresAt": "1765100000", "fxQuoteHash": "0x..." },
  "quoteSignature": "0x...",
  "payer": "0xCustomer",
  "validAfter": "0",
  "validBefore": "1765100600",
  "v": 27,
  "r": "0x...",
  "s": "0x..."
}
```

Success:

```json
{ "hash": "0x...", "blockNumber": 5127000 }
```

The relayer validates the merchant, the signed quote, the payer balance, and
the authorization window before it submits `payWithAuthorization`. It cannot
change the merchant or amount because both are signed.

### 4. Receipt

`GET /api/receipt?tx=<txHash>` or `GET /api/receipt?orderId=<orderId>`.

The response contains a `sealed` object:

```json
{
  "sealed": {
    "receipt": { "version": "kova-receipt/1", "chainId": 44005, "checkout": "0x...", "txHash": "0x...", "blockNumber": 5127000, "orderId": "0x...", "merchant": { "handle": "lagoscoffee", "name": "Lagos Artisan Coffee Ltd", "payout": "0x..." }, "payer": "0x...", "amount": "10.000000", "fee": "0.050000", "net": "9.950000", "currency": "tUSD8", "fx": null, "paidAt": "2026-12-07T..." },
    "receiptHash": "0x...",
    "signature": "base64...",
    "publicKey": "base64...",
    "keyId": "kova-2026-12",
    "algorithm": "ML-DSA-65"
  },
  "onchain": { "txHash": "0x...", "blockNumber": 5127000, "explorer": "https://explorer-test.qday.info/tx/0x...", "fxMatched": false }
}
```

To verify without trusting the client, `POST /api/receipt/verify` with
`{ "sealed": ... }`. The server pins the configured PQC public key and key ID,
so a receipt signed with an attacker's key is rejected.

---

## Gasless link drop

The link has two parts: `dropId` (public) and `secret` (bearer secret). Put the
secret in the URL fragment, never in a query string or server log:

```text
/claim/<dropId>#<secret>
```

The fragment is not sent to the server when the page loads. The claim screen
reads it and sends it once to the claim endpoint.

### 1. `POST /api/linkdrops/prepare`

The server generates the drop id, secret, expiry, and typed data. Nothing is
written on-chain yet.

```json
{ "sender": "0xSender", "amount": "20000000", "ttlSeconds": 86400 }
```

`ttlSeconds` is optional. It must be between 15 minutes and 30 days. Default:
24 hours. The response is `Cache-Control: no-store`.

```json
{
  "dropId": "0x...",
  "secret": "0x...",
  "secretHash": "0x...",
  "sender": "0x...",
  "amount": "20000000",
  "expiresAt": 1765186400,
  "validAfter": "0",
  "validBefore": "1765101800",
  "nonce": "0x...",
  "chainId": 44005,
  "linkDrop": "0x...",
  "claimPath": "/claim/0x...#0x...",
  "typedData": {
    "domain": { "name": "tUSD8", "version": "2", "chainId": 44005, "verifyingContract": "0x456569838f1d43009A91ebA4263147Afd7233483" },
    "types": { "ReceiveWithAuthorization": [ ... ] },
    "primaryType": "ReceiveWithAuthorization",
    "message": {
      "from": "0xSender",
      "to": "0xLinkDrop",
      "value": "20000000",
      "validAfter": "0",
      "validBefore": "1765101800",
      "nonce": "0x..."
    }
  },
  "next": "Sign typedData with the sender wallet, then POST the signature to /api/linkdrops."
}
```

Show the claim link immediately so the sender can copy it before signing.

### 2. `POST /api/linkdrops`

```json
{
  "dropId": "0x...",
  "sender": "0xSender",
  "amount": "20000000",
  "expiresAt": "1765186400",
  "secretHash": "0x...",
  "validAfter": "0",
  "validBefore": "1765101800",
  "signature": "0x..."
}
```

The server verifies the EIP-3009 signature, simulates, and submits
`createWithAuthorization`. Success:

```json
{ "dropId": "0x...", "status": "created", "txHash": "0x...", "blockNumber": 5127000, "explorer": "https://explorer-test.qday.info/tx/0x..." }
```

### 3. `GET /api/linkdrops/:id`

Returns the on-chain state. It never returns the secret.

```json
{
  "drop": { "dropId": "0x...", "sender": "0x...", "amount": "20000000", "expiresAt": 1765186400, "expiresAtIso": "2026-12-08T...", "secretHash": "0x...", "claimed": false, "refunded": false },
  "status": "claimable",
  "linkDrop": "0x...",
  "chainId": 44005,
  "explorer": "https://explorer-test.qday.info/address/0x..."
}
```

`status` is one of `claimable`, `claimed`, `refunded`, `expired`.

### 4. `POST /api/linkdrops/:id/claim-intent`

The recipient enters a wallet address, then signs a short-lived claim intent.
No tQDAY is needed. The signature stops the relayer from redirecting the funds
to a different address.

```json
{ "recipient": "0xRecipient", "ttlSeconds": 600 }
```

The response contains the exact `typedData` to sign:

```json
{
  "dropId": "0x...",
  "secretHash": "0x...",
  "recipient": "0x...",
  "validUntil": "1765100600",
  "expiresAt": 1765186400,
  "amount": "20000000",
  "chainId": 44005,
  "linkDrop": "0x...",
  "typedData": {
    "domain": { "name": "KovaLinkDrop", "version": "1", "chainId": 44005, "verifyingContract": "0x..." },
    "types": { "Claim": [{ "name": "dropId", "type": "bytes32" }, { "name": "secretHash", "type": "bytes32" }, { "name": "recipient", "type": "address" }, { "name": "validUntil", "type": "uint64" }] },
    "primaryType": "Claim",
    "message": { "dropId": "0x...", "secretHash": "0x...", "recipient": "0x...", "validUntil": "1765100600" }
  }
}
```

### 5. `POST /api/linkdrops/:id/claim`

```json
{
  "recipient": "0xRecipient",
  "secret": "0x...",
  "validUntil": "1765100600",
  "signature": "0x..."
}
```

The server checks `keccak256(secret) == drop.secretHash`, the expiry, the
duplicate flags, and the recipient signature. The relayer then calls
`claimWithSignature(dropId, secret, recipient, validUntil, signature)`.
Success:

```json
{ "dropId": "0x...", "status": "claimed", "recipient": "0x...", "txHash": "0x...", "blockNumber": 5127001, "explorer": "..." }
```

The secret is a bearer credential. Anyone who has the link can choose their own
recipient and sign for it; that is the product behavior. The recipient
signature still prevents a compromised relayer from redirecting an honest
claim. Do not put the secret in analytics, referrer headers, or server logs.

### 6. `POST /api/linkdrops/:id/refund`

Only after expiry. The sender signs a refund intent; the relayer submits it, so
the sender also stays gasless.

Typed data:

```json
{
  "domain": { "name": "KovaLinkDrop", "version": "1", "chainId": 44005, "verifyingContract": "0xLinkDrop" },
  "types": { "Refund": [{ "name": "dropId", "type": "bytes32" }, { "name": "validUntil", "type": "uint64" }] },
  "primaryType": "Refund",
  "message": { "dropId": "0x...", "validUntil": "1765190000" }
}
```

Request:

```json
{ "validUntil": "1765190000", "signature": "0x..." }
```

Success:

```json
{ "dropId": "0x...", "status": "refunded", "sender": "0x...", "amount": "20000000", "txHash": "0x...", "blockNumber": 5127002, "explorer": "..." }
```

---

## PQC public key

### `GET /api/pqc` or `GET /.well-known/kova-pqc.json`

```json
{
  "algorithm": "ML-DSA-65",
  "keyId": "kova-2026-12",
  "publicKey": "base64...",
  "context": "kova-receipt-v1"
}
```

Receipts are signed over the SHA-256 hash of canonical JSON with the ML-DSA-65
key and the `kova-receipt-v1` context. A verifier must check both the canonical
hash and the signature, and must pin the public key to this endpoint.

---

## Merchant onboarding (operator script)

There is no public registration API. Merchants register directly with their
wallet from `/app/merchants` and pay their own testnet gas. Registration alone
does not verify a merchant. The operator seeds or verifies merchants with:

```bash
npm run seed
npm run verify-merchant -- lagoscoffee true
```

The demo seed creates and verifies `@lagoscoffee`, `@adasstudio`, and
`@mushinfresh`. A production onboarding flow should add a merchant-signed
registration transaction and a real KYB step.

## Workspace reads

- `GET /api/orders/:id` returns `{ "paid": true }` or `{ "paid": false }` from
  the checkout contract. An unpaid result is not proof an off-chain bill exists.
- `GET /api/merchants/:handle/payments` returns `{ merchant, payments }` with
  the latest 20 matching checkout events in the last 5,000 blocks. Each event
  carries gross amount and fee in integer tUSD8 base units.

## Not implemented

- An on-chain FX oracle. The quote service uses a dated daily USD/NGN reference feed instead.
- Multiple relayers or a public relay market.
- Mainnet.
- Database index; the core reads chain state and event logs directly.
