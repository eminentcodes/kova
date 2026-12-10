import {
  encodeAbiParameters,
  keccak256,
  parseSignature,
  toHex,
  verifyTypedData,
  type Address,
  type Hex,
} from "viem";
import {
  CHAIN_ID,
  CHECKOUT_ADDRESS,
  LINKDROP_ADDRESS,
  TUSD8_ADDRESS,
} from "./chain";
import { canonicalJson } from "./format";
import type { FxQuote, QuoteResponse } from "./types";

export const orderQuoteTypes = {
  OrderQuote: [
    { name: "orderId", type: "bytes32" },
    { name: "merchant", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "expiresAt", type: "uint64" },
    { name: "fxQuoteHash", type: "bytes32" },
  ],
} as const;

export function checkoutDomain(checkout: Address = CHECKOUT_ADDRESS) {
  return {
    name: "KovaCheckout",
    version: "1",
    chainId: CHAIN_ID,
    verifyingContract: checkout,
  } as const;
}

export function hashFxQuote(fx: FxQuote): Hex {
  return keccak256(toHex(canonicalJson(fx)));
}

export function orderNonce(orderId: Hex, checkout: Address = CHECKOUT_ADDRESS): Hex {
  return keccak256(
    encodeAbiParameters(
      [{ type: "address" }, { type: "bytes32" }],
      [checkout, orderId],
    ),
  );
}

export function linkDropCreateNonce(dropId: Hex, linkDrop: Address = LINKDROP_ADDRESS): Hex {
  return keccak256(
    encodeAbiParameters(
      [{ type: "address" }, { type: "bytes32" }],
      [linkDrop, dropId],
    ),
  );
}

export function linkDropSecretHash(secret: Hex): Hex {
  return keccak256(secret);
}

export async function verifyQuote(response: QuoteResponse): Promise<boolean> {
  return verifyTypedData({
    address: response.quoteSigner,
    domain: checkoutDomain(response.checkout),
    types: orderQuoteTypes,
    primaryType: "OrderQuote",
    message: {
      orderId: response.quote.orderId,
      merchant: response.quote.merchant,
      amount: BigInt(response.quote.amount),
      expiresAt: BigInt(response.quote.expiresAt),
      fxQuoteHash: response.quote.fxQuoteHash,
    },
    signature: response.quoteSignature,
  });
}

export const receiveWithAuthorizationTypes = {
  ReceiveWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
} as const;

export function tusd8Domain() {
  return {
    name: "tUSD8",
    version: "2",
    chainId: CHAIN_ID,
    verifyingContract: TUSD8_ADDRESS,
  } as const;
}

export function transferAuthorizationMessage(input: {
  from: Address;
  to: Address;
  value: bigint;
  validAfter: bigint;
  validBefore: bigint;
  nonce: Hex;
}) {
  return {
    from: input.from,
    to: input.to,
    value: input.value,
    validAfter: input.validAfter,
    validBefore: input.validBefore,
    nonce: input.nonce,
  } as const;
}

export const claimTypes = {
  Claim: [
    { name: "dropId", type: "bytes32" },
    { name: "secretHash", type: "bytes32" },
    { name: "recipient", type: "address" },
    { name: "validUntil", type: "uint64" },
  ],
} as const;

export const refundTypes = {
  Refund: [
    { name: "dropId", type: "bytes32" },
    { name: "validUntil", type: "uint64" },
  ],
} as const;

export function linkDropDomain(linkDrop: Address = LINKDROP_ADDRESS) {
  return {
    name: "KovaLinkDrop",
    version: "1",
    chainId: CHAIN_ID,
    verifyingContract: linkDrop,
  } as const;
}

export function splitSignature(signature: Hex): { v: number; r: Hex; s: Hex } {
  const parsed = parseSignature(signature);
  const v = parsed.v ?? BigInt(27 + (parsed.yParity ?? 0));
  return { v: Number(v), r: parsed.r, s: parsed.s };
}
