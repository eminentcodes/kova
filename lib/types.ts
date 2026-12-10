import type { Address, Hex } from "viem";

export type Merchant = {
  owner: Address;
  payout: Address;
  handle: string;
  name: string;
  metadataURI: string;
  verified: boolean;
};

export type FxQuote = {
  quoteId: string;
  ngn: string;
  rate: string;
  usd: string;
  quotedAt: string;
  expiresAt: string;
  source: string;
  observedAt?: string;
};

export type OrderQuote = {
  orderId: Hex;
  merchant: Address;
  amount: string;
  expiresAt: string;
  fxQuoteHash: Hex;
};

export type QuoteResponse = {
  quote: OrderQuote;
  quoteSignature: Hex;
  fx: FxQuote;
  merchant: Merchant;
  chainId: number;
  checkout: Address;
  quoteSigner: Address;
  feeBps: number;
};

export type PaymentRecord = {
  orderId: Hex;
  payer: Address;
  merchant: Address;
  amount: string;
  fee: string;
  fxQuoteHash: Hex;
  paidAt: number;
  txHash: Hex;
  blockNumber: number;
};

export type Receipt = {
  version: "kova-receipt/1";
  chainId: number;
  checkout: Address;
  txHash: Hex;
  blockNumber: number;
  orderId: Hex;
  merchant: { handle: string; name: string; payout: Address };
  payer: Address;
  amount: string;
  fee: string;
  net: string;
  currency: "tUSD8";
  fx: FxQuote | null;
  paidAt: string;
};

export type SealedReceipt = {
  receipt: Receipt;
  receiptHash: Hex;
  signature: string;
  publicKey: string;
  keyId: string;
  algorithm: "ML-DSA-65";
};

export type LinkDrop = {
  dropId: Hex;
  sender: Address;
  amount: string;
  expiresAt: number;
  secretHash: Hex;
  claimed: boolean;
  refunded: boolean;
};
