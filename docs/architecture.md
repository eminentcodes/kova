# Kova Pay: Technical Architecture

**Historical design.** The current merchant product issues bills by link or QR. The treasury funds checkout gas; new personal transfers are retired. New deployments need the registry and checkout only. See [current implementation](../README.md) for operational instructions.

**Status:** Draft v1, 5 December 2026  
**Parent plan:** [../projectplan.md](../projectplan.md)  
**Network:** QDay Aevum Testnet, chain ID `44005`

---

## 1. System context

Kova has four moving parts:

1. A Next.js app for merchants and customers.
2. Three Solidity contracts on Aevum testnet.
3. A relayer that sponsors gas for customer and recipient actions.
4. A receipt service that signs canonical payment receipts with ML-DSA-65.

The chain is the source of truth for money. Postgres is an index for fast screens. The relayer is a hot wallet with a small balance. The PQC signer is separate from the relayer and treasury keys.

### 1.1 Network constants

| Item | Value |
| --- | --- |
| Chain ID | `44005` |
| RPC | `https://rpc-test.qday.info` |
| Explorer | `https://explorer-test.qday.info` |
| Gas token | tQDAY, 18 decimals |
| tUSD8 | `0x456569838f1d43009A91ebA4263147Afd7233483`, 6 decimals |
| tUSD8 EIP-712 domain | `name: "tUSD8"`, `version: "2"` |
| Multicall3 | `0xcA11bde05977b3631167028862bE2a173976CA11` |
| EVM version | Shanghai |
| Log range limit | 1,000 blocks per `eth_getLogs` call |
| Transport | HTTPS only, no WebSocket |

### 1.2 Aevum gotchas

- Compile with `evm_version = "shanghai"`. Do not use `MCOPY`, `TSTORE`, or blob opcodes.
- Use legacy transactions where the starter kit does. It is the safest path on this chain.
- Poll for receipts over HTTPS. There is no WebSocket RPC.
- Read events in 1,000-block chunks.
- Claim faucet tokens early. Limits are per address and per day.
- All settlement must happen on Aevum testnet. A payment on Base or another chain does not count for the challenge.

### 1.3 Trust boundaries

| Trusted party | What it can do | Why it is acceptable for the demo | Production change |
| --- | --- | --- | --- |
| Kova quote signer | Sign the merchant, amount, expiry, and FX hash for an order | Contract and browser both verify the signature; relayer cannot alter it | Merchant session keys or threshold signing |
| Kova verifier | Mark a merchant as verified | Manual KYB is out of scope for a 6-day build | External KYB provider and appeal process |
| Relayer | Submit customer and recipient authorizations | It cannot change the amount or merchant because those are signed | Multiple relays, bonding, or a public relay market |
| PQC signer | Seal a receipt | It signs only receipts rebuilt from chain events | Threshold signing and a public transparency log |
| Postgres | Store order and merchant metadata | Amounts and receipts are rebuilt from chain events | Same, plus audit logs |

The customer's EIP-3009 signature binds the amount and the checkout contract. The signed order quote binds the merchant, amount, expiry, and FX context. The contract checks both. That is the core safety property.

---

## 2. Contracts

### 2.1 KovaRegistry

Purpose: map human-readable handles to payout addresses and a verification flag.

```solidity
struct Merchant {
    address owner;
    address payout;
    string handle;
    string name;
    string metadataURI;
    bool verified;
}

mapping(bytes32 handleHash => Merchant) private _merchants;
mapping(address payout => bytes32 handleHash) private _payoutToHandle;

function register(
    bytes32 handleHash,
    address payout,
    string calldata handle,
    string calldata name,
    string calldata metadataURI
) external;

function setPayout(bytes32 handleHash, address payout) external;
function verify(bytes32 handleHash, bool status) external;
function merchantOf(bytes32 handleHash) external view returns (Merchant memory);
function isVerified(address payout) external view returns (bool);
```

Rules:

- Handle is lowercase, 3 to 32 characters, `[a-z0-9_]` only.
- `handleHash = keccak256(bytes(handle))`.
- One handle per hash. One payout address per handle. A payout address can own only one handle in the MVP.
- Only the merchant owner can change the payout.
- Only the verifier role can set `verified`.
- Emit `MerchantRegistered(handleHash, handle, owner, payout, name)`.
- Emit `PayoutUpdated(handleHash, oldPayout, newPayout)`.
- Emit `MerchantVerified(handleHash, verified)`.

The checkout calls `isVerified(merchant)` before accepting a POS payment. Link drops do not require a verified merchant because they are peer to peer.

Handle normalization happens off-chain before the transaction. The contract stores the normalized string and hash. The app rejects handles that do not match the normalized form.

### 2.2 KovaCheckout

Purpose: settle a verified merchant payment with an EIP-3009 authorization and split the 0.5% fee.

```solidity
struct OrderQuote {
    bytes32 orderId;
    address merchant;
    uint256 amount;
    uint64 expiresAt;
    bytes32 fxQuoteHash;
}

function payWithAuthorization(
    OrderQuote calldata quote,
    bytes calldata quoteSignature,
    address payer,
    uint256 validAfter,
    uint256 validBefore,
    uint8 v,
    bytes32 r,
    bytes32 s
) external;

function pay(
    OrderQuote calldata quote,
    bytes calldata quoteSignature
) external;
```

EIP-712 quote:

```text
Domain: name="KovaCheckout", version="1", chainId=44005, verifyingContract=<checkout>
Type: OrderQuote(bytes32 orderId,address merchant,uint256 amount,uint64 expiresAt,bytes32 fxQuoteHash)
```

Rules:

- `quoteSignature` must recover to `quoteSigner`. The owner can rotate `quoteSigner`.
- `quote.expiresAt` must be in the future.
- `quote.merchant` must be verified in the registry.
- `quote.amount` must be greater than zero.
- `orderId` can be paid once.
- EIP-3009 nonce must be `keccak256(abi.encode(address(this), quote.orderId))`.
- EIP-3009 `to` must be the checkout contract.
- EIP-3009 `value` must equal `quote.amount`.
- `validBefore` must be within a short window, at most 1 hour.
- Fee is computed by the contract: `fee = amount * feeBps / 10_000`. Default `feeBps = 50`.
- Merchant receives `amount - fee`. Treasury receives `fee`.
- Emit `PaymentReceived(orderId, payer, merchant, amount, fee, fxQuoteHash, paidAt)`.
- Owner can pause the contract.
- No upgradeable proxy. Keep the contract small and test it.

The standard `pay` path exists for a fallback demo where the buyer pays gas. It pulls tUSD8 with `safeTransferFrom` after an approval. The gasless path is the primary flow.

Why the quote signature matters: the customer's EIP-3009 authorization sends funds to the checkout contract, not to a merchant address. Without a signed quote, a malicious relayer could redirect the payment to another merchant. The quote binds merchant, amount, expiry, and FX context. The pay page verifies the same signature before the customer signs, so the customer sees exactly what the contract will enforce.

### 2.3 KovaLinkDrop

Purpose: let a sender escrow tUSD8 and share a claim link. The recipient claims without gas, and the sender can refund after expiry.

```solidity
struct Drop {
    address sender;
    uint96 amount;
    uint64 expiresAt;
    bytes32 secretHash;
    bool claimed;
    bool refunded;
}

mapping(bytes32 dropId => Drop) private _drops;

function createWithAuthorization(
    bytes32 dropId,
    address sender,
    uint256 amount,
    uint64 expiresAt,
    bytes32 secretHash,
    uint256 validAfter,
    uint256 validBefore,
    uint8 v,
    bytes32 r,
    bytes32 s
) external;

function claimWithSignature(
    bytes32 dropId,
    bytes32 secret,
    address recipient,
    uint64 validUntil,
    bytes calldata signature
) external;

function claim(bytes32 dropId, bytes32 secret, address recipient) external;
function refund(bytes32 dropId) external;
function refundWithSignature(bytes32 dropId, uint64 validUntil, bytes calldata signature) external;
```

Rules:

- `createWithAuthorization` pulls tUSD8 from the sender with EIP-3009.
- Nonce is `keccak256(abi.encode(address(this), dropId))`.
- `secretHash = keccak256(bytes(secret))`. The plaintext secret never goes on-chain.
- `amount` must fit in `uint96` and be greater than zero.
- `expiresAt` must be in the future.
- `claimWithSignature` verifies EIP-712 `Claim(bytes32 dropId,bytes32 secretHash,address recipient,uint64 validUntil)` from `recipient`.
- The contract checks `keccak256(bytes(secret)) == secretHash`.
- The drop must not be claimed or refunded. The claim must happen before expiry.
- The full amount goes to the recipient. Kova takes no fee.
- `claim` is the trusted fallback for users who cannot sign. Restrict it to `claimRelayer` and label it in the UI.
- `refund` is sender-only, after expiry, and only if unclaimed.
- `refundWithSignature` verifies EIP-712 `Refund(bytes32 dropId,uint64 validUntil)` from the sender, so the refund can also be relayed without gas.
- Emit `LinkDropCreated`, `LinkDropClaimed`, `LinkDropRefunded`.

The recipient-signed claim is what stops a relayer from front-running the secret and redirecting the funds. The API uses `claimWithSignature`; the secret-only `claim` function remains a trusted fallback and is not exposed by the public routes.

### 2.4 Shanghai compatibility

OpenZeppelin 5.6's `EIP712` base imports `MessageHashUtils`, `Strings`, and `Bytes`; `Bytes` uses the Cancun-only `mcopy` opcode. Aevum targets Shanghai, so Kova keeps a small local EIP-712 base at `contracts/src/lib/EIP712.sol` and compiles with `viaIR` to avoid stack-depth failures. `scripts/check-shanghai.mjs` walks the deployed bytecode and rejects `MCOPY`, `TLOAD`, `TSTORE`, `BLOBHASH`, and `BLOBBASEFEE` before deployment.

### 2.5 Contract events

```solidity
event PaymentReceived(
    bytes32 indexed orderId,
    address indexed payer,
    address indexed merchant,
    uint256 amount,
    uint256 fee,
    bytes32 fxQuoteHash,
    uint64 paidAt
);

event LinkDropCreated(
    bytes32 indexed dropId,
    address indexed sender,
    uint256 amount,
    uint64 expiresAt,
    bytes32 secretHash
);

event LinkDropClaimed(
    bytes32 indexed dropId,
    address indexed recipient,
    uint256 amount
);

event LinkDropRefunded(
    bytes32 indexed dropId,
    address indexed sender,
    uint256 amount
);
```

The app indexes these events into Postgres for fast reads. The receipt service reads the transaction receipt directly and does not trust the index for amounts.
---

## 3. Gasless sequences

### 3.1 Checkout payment

```mermaid
sequenceDiagram
  participant C as Customer wallet
  participant P as Pay page
  participant R as Relayer
  participant K as KovaCheckout
  participant T as tUSD8
  participant M as Merchant
  P->>C: Show quote and verified merchant
  C->>P: Sign EIP-3009 authorization
  P->>R: POST /api/relay/pay
  R->>R: Validate order, amount, expiry, rate limit
  R->>K: Simulate payWithAuthorization
  R->>K: Submit transaction, pays tQDAY gas
  K->>T: receiveWithAuthorization
  T-->>K: Transfer amount to checkout
  K->>M: Net amount
  K->>K: Fee to treasury
  K-->>R: PaymentReceived event
  R-->>P: Transaction hash
```

The customer wallet signs typed data. It does not send a transaction. The relayer pays tQDAY. The customer needs zero gas.

The EIP-3009 typed data uses the tUSD8 domain:

```text
name: "tUSD8"
version: "2"
chainId: 44005
verifyingContract: 0x456569838f1d43009A91ebA4263147Afd7233483
```

The message fields are `from`, `to`, `value`, `validAfter`, `validBefore`, and `nonce`. The nonce is derived from the order, so the signature cannot be reused for another order.

### 3.2 Link-drop create

```mermaid
sequenceDiagram
  participant S as Sender
  participant R as Relayer
  participant L as KovaLinkDrop
  S->>S: Generate secret and dropId
  S->>R: EIP-3009 authorization
  R->>L: createWithAuthorization
  L-->>S: LinkDropCreated
  S->>S: Build claim URL with secret in fragment
```

The sender signs an authorization to the escrow contract. The relayer submits it. The sender does not need gas.

The claim URL looks like this:

```text
https://<app>/claim/<dropId>#<secret>
```

The fragment stays in the browser. It is not sent in the HTTP request, server logs, or referrer headers. The claim page reads it with `window.location.hash` and only sends it to the claim API when the recipient taps claim.

### 3.3 Link-drop claim

```mermaid
sequenceDiagram
  participant C as Recipient
  participant R as Relayer
  participant L as KovaLinkDrop
  C->>C: Open link, read secret from fragment
  C->>C: Sign claim intent
  C->>R: POST /api/linkdrops/:id/claim
  R->>L: claimWithSignature
  L-->>C: Full amount
```

The recipient signs an EIP-712 claim intent and the relayer pays the gas. That signature binds the recipient for this submission. The link remains a bearer credential until settlement, and the relayer must be trusted with its secret.

### 3.4 Refund

After expiry, the sender calls the refund endpoint. The relayer submits `refund(dropId)` or the sender submits it directly. The contract checks that the caller is the sender, the drop is unclaimed, and the expiry has passed. The full amount returns to the sender.

---

## 4. Receipt seal

### 4.1 Canonical receipt

The receipt service builds the document from the chain event and the verified merchant record.

```json
{
  "version": "kova-receipt/1",
  "chainId": 44005,
  "checkout": "0x...",
  "txHash": "0x...",
  "blockNumber": 123456,
  "orderId": "0x...",
  "merchant": {
    "handle": "lagoscoffee",
    "name": "Lagos Artisan Coffee Ltd",
    "payout": "0x..."
  },
  "payer": "0x...",
  "amount": "10.000000",
  "fee": "0.050000",
  "net": "9.950000",
  "currency": "tUSD8",
  "fx": {
    "ngn": "15000.00",
    "rate": "1500.00",
    "quoteId": "...",
    "quotedAt": "2026-12-08T12:30:00Z"
  },
  "paidAt": "2026-12-08T12:34:56Z"
}
```

Canonicalization rules:

- Sort keys lexicographically at every level.
- No whitespace between tokens.
- Amounts are decimal strings with 6 places for tUSD8.
- Timestamps are UTC ISO 8601 with a `Z`.
- The receipt has no undefined or null fields. Omit optional fields instead.

### 4.2 Signing

Use `@noble/post-quantum` 0.7.x with ML-DSA-65.

```ts
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { sha256 } from "@noble/hashes/sha2.js";

const canonical = canonicalJson(receipt);
const hash = sha256(new TextEncoder().encode(canonical));
const signature = ml_dsa65.sign(hash, secretKey, {
  context: new TextEncoder().encode("kova-receipt-v1"),
});
```

Store `receipt_hash`, `signature` in base64, `key_id`, and `canonical_json`. Publish the public key at `/.well-known/kova-pqc.json`.

### 4.3 Verification

The browser:

1. Fetches the receipt, signature, and public key.
2. Recomputes the canonical JSON and SHA-256 hash.
3. Calls `ml_dsa65.verify(signature, hash, publicKey, { context })`.
4. Fetches the transaction receipt from Aevum.
5. Decodes the `PaymentReceived` event.
6. Compares `payer`, `merchant`, `amount`, `fee`, `orderId`, and `paidAt`.
7. Shows two independent checks.

A tamper test changes one field in the displayed JSON. The hash changes, the signature fails, and the on-chain comparison also fails. The page shows both failures.

### 4.4 Key management

- Generate the ML-DSA-65 key pair once during setup.
- Store the secret key in a server-only environment variable.
- Commit only the public key and key ID.
- Include `kid` in the receipt and the well-known file.
- Rotate by publishing a new key and keeping the old public key available for old receipts.
- Never sign user-supplied JSON. Sign only receipts rebuilt from chain data.
- Log every signing request with the order ID and receipt hash, not the secret key.

### 4.5 Honest limits

The PQC seal proves that the receipt document was not edited after signing. It does not prove that the payment was honest beyond what the chain enforces, and it does not make the chain quantum-safe. The on-chain event is the settlement source of truth. The seal is an accounting and dispute tool.

The QDay PQC SDK is Go, so the web app uses a JavaScript implementation. If time allows, add a small Go check that verifies the same receipt with the QDay SDK. That cross-check is a strong demo detail, but it is not required for the MVP.

---

## 5. QR, Confirmation of Payee, and FX

### 5.1 QR payload

```text
https://<app>/pay/<orderId>
```

No private keys, amounts, or merchant addresses in the QR. The pay page fetches the order and resolves the merchant. This keeps the QR short and makes the on-chain registry the source of truth.

### 5.2 Payee resolution

1. Fetch the order and signed quote.
2. Verify the quote signature with `verifyTypedData` against the published `quoteSigner`.
3. Compute `handleHash = keccak256(bytes(handle))`.
4. Read `KovaRegistry.merchantOf(handleHash)`.
5. Check that `merchant.payout == quote.merchant`.
6. Check `merchant.verified == true`.
7. Display the registered business name and handle.

Display states:

- **Verified:** green badge, business name, handle, payout, amount, fee.
- **Unverified:** amber warning, "This business has not completed Kova verification." The contract rejects POS payments to unverified merchants.
- **Mismatch:** red warning, "The QR code does not match the registered merchant." Disable payment.

The signed quote is verified twice: in the browser and in the contract. A scammer can replace a sticker, but they cannot make a different merchant pass the registry and quote checks.

### 5.3 FX quote

The server reads the daily USD/NGN reference rate from ExchangeRate-API. It signs the rate and its publication time with each five-minute quote. A missing, invalid or stale feed cannot produce a quote.

```json
{
  "quoteId": "q_...",
  "ngn": "15000.00",
  "rate": "1500.00",
  "usd": "10.000000",
  "expiresAt": "2026-12-08T12:35:00Z",
  "source": "ExchangeRate-API",
  "observedAt": "2026-12-08T00:02:00.000Z"
}
```

The server computes `fxQuoteHash = keccak256(canonicalJson(fxQuote))`. The order quote includes that hash. The checkout emits it. The receipt shows the full FX context.

The review shows the reference rate, its source and its UTC publication date. The rate is not a bank offer or an executable market price.

---

## 6. Data model and API

### 6.1 Tables

| Table | Key columns | Notes |
| --- | --- | --- |
| `merchants` | `id`, `handle`, `name`, `owner_address`, `payout_address`, `verified`, `metadata_uri`, `created_at` | Mirror of registry data |
| `orders` | `id`, `merchant_id`, `amount_ngn`, `amount_usd`, `fx_rate`, `fx_quote_hash`, `quote_signature`, `expires_at`, `status`, `payer`, `tx_hash`, `paid_at` | Created by POS |
| `link_drops` | `id`, `sender`, `amount`, `secret_hash`, `expires_at`, `status`, `recipient`, `claim_tx`, `refund_tx` | Never store the plaintext secret |
| `receipts` | `order_id`, `canonical_json`, `receipt_hash`, `pqc_signature`, `pqc_key_id`, `created_at` | Rebuilt from chain event |
| `relay_limits` | `bucket`, `window_start`, `count` | Only if Redis is unavailable |

Indexes: `orders.status`, `orders.merchant_id`, `orders.created_at`, `link_drops.status`, `link_drops.expires_at`.

The database is an index. Any receipt shown to a judge must be reproducible from the chain event and the merchant registry.

### 6.2 API routes

| Method | Path | Purpose | Auth |
| --- | --- | --- | --- |
| `POST` | `/api/merchants` | Register merchant profile | Wallet signature |
| `GET` | `/api/merchants/:handle` | Read profile and verification status | Public |
| `POST` | `/api/quote` | Create a signed POS quote from NGN | Public, verified merchant required |
| `POST` | `/api/relay/pay` | Submit gasless checkout | Public, rate limited |
| `POST` | `/api/linkdrops/prepare` | Generate drop id, secret, expiry, typed data | Public, rate limited |
| `POST` | `/api/linkdrops` | Create a link drop | Sender signature |
| `GET` | `/api/linkdrops/:id` | Read drop metadata, not the secret | Public |
| `POST` | `/api/linkdrops/:id/claim-intent` | Build recipient claim typed data | Public |
| `POST` | `/api/linkdrops/:id/claim` | Submit claim | Recipient signature |
| `POST` | `/api/linkdrops/:id/refund` | Refund expired drop | Sender signature |
| `GET` | `/api/receipt?tx=...` or `?orderId=...` | Build and sign receipt from chain | Public |
| `POST` | `/api/receipt/verify` | Verify a sealed receipt, pinned to Kova's key | Public |
| `GET` | `/.well-known/kova-pqc.json` | Publish PQC public keys | Public |
| `GET` | `/api/health` | Relayer balance and chain status | Public |

Relayer rules:

- Only call the three Kova contracts.
- Only the payment and link-drop functions.
- Validate the order against the database and the signed quote.
- Simulate before sending.
- Rate limit per IP, per payer, and per recipient.
- Daily transaction cap.
- Idempotency key per order or drop.
- Refuse anvil keys on testnet.
- Return a clear error when the relayer is out of gas.

---

## 7. Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Contracts | Solidity 0.8.24, Foundry, OpenZeppelin | Matches the starter kit, fast tests, Shanghai-safe |
| Web | Next.js App Router, React, TypeScript | Standard deployment target, server routes for the relayer |
| Wallet | wagmi, viem, RainbowKit | Starter-kit compatible, mobile wallet support |
| Styling | Tailwind CSS plus a small component layer | Fast, consistent, no design system rewrite |
| Database | Supabase Postgres | Managed Postgres, easy Vercel integration, free tier |
| Rate limits | Upstash Redis | Works on serverless; in-memory fallback for local only |
| PQC | `@noble/post-quantum` 0.7.x, ML-DSA-65 | Pure JavaScript, browser verification, FIPS 204 |
| Event reads | viem with 1,000-block chunks | Aevum `eth_getLogs` limit |
| Tests | Foundry unit and fork tests, one Playwright happy path | Cover money paths first |
| CI | GitHub Actions | Build, test, Shanghai opcode check, typecheck |
| Deploy | Vercel plus Aevum testnet | One public URL, real chain activity |

---

## 8. Repo layout

```text
kova/
  contracts/
    src/KovaRegistry.sol
    src/KovaCheckout.sol
    src/KovaLinkDrop.sol
    test/
    script/
    foundry.toml
  web/
    src/app/
    src/components/
    src/lib/
    src/app/api/
  packages/
    kova-sdk/
      src/chain.ts
      src/contracts.ts
      src/eip3009.ts
      src/quotes.ts
      src/receipts.ts
      src/qr.ts
  supabase/
    migrations/
  docs/
    architecture.md
    threat-model.md
    demo-script.md
  scripts/
    generate-pqc-keys.ts
    seed-merchants.ts
    check-shanghai.mjs
  README.md
  LICENSE
  NOTICE.md
```

Keep the starter kit's MIT notice if any code is copied. Add a `NOTICE.md` listing third-party dependencies and licenses.

---

## 9. Open technical questions

1. Does `@noble/post-quantum` ML-DSA-65 verification run fast enough in a low-end mobile browser for the live demo? Test on the demo phone before Thursday.
2. Does the relayer need Upstash Redis for the exact demo load, or is in-memory enough? Use Redis if the deploy target is serverless.
3. Should the merchant registration transaction be sponsored too? It is one gas transaction; leaving it paid keeps the contract smaller.
4. Do we need a standard-payment fallback in the pay page in case the relayer is down? Yes, ship it behind a secondary button.
5. Should the receipt signer run in a Next.js route or a separate service? The route is faster to build; a separate service is cleaner if the key needs isolation.
6. Do we cross-check one receipt with QDay's Go PQC SDK? Only after the two flows pass.
