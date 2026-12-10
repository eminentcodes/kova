import { formatUnits, isAddress, type Hex } from "viem";
import { base64UrlDecode, base64UrlEncode } from "./format";
import type { FxQuote, OrderQuote, QuoteResponse } from "./types";

export const handlePattern = /^[a-z0-9_]{3,32}$/;
export const hexId = (value: unknown): value is Hex => typeof value === "string" && /^0x[\da-f]{64}$/i.test(value);
export const cleanHandle = (value: string) => value.trim().toLowerCase().replace(/^@/, "");
export function readableUnits(units: bigint) { const [whole, fraction = ""] = formatUnits(units,6).split("."); return `${BigInt(whole).toLocaleString("en-US")}.${fraction.padEnd(2,"0")}`; }
export function splitUnits(gross: bigint, bps = 50) { const fee = gross * BigInt(bps) / 10_000n; return { gross, fee, net: gross-fee }; }
export function validBill(naira: string) { return /^\d{1,8}(\.\d{1,2})?$/.test(naira) && Number(naira) >= 1 && Number(naira) <= 10_000_000; }

export async function api<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, { method: body === undefined ? "GET" : "POST", cache:"no-store", headers: body === undefined ? undefined : {"Content-Type":"application/json"}, body: body === undefined ? undefined : JSON.stringify(body), signal });
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) throw new Error(typeof data?.error === "string" ? data.error : "Kova could not complete the request. Try again.");
  return data as T;
}

export function billPath(result: QuoteResponse) {
  const { quote, merchant, quoteSignature, fx } = result;
  const pack = [merchant.handle, quote.merchant, quote.amount, quote.expiresAt, quote.fxQuoteHash, quoteSignature, fx];
  return `/pay/${quote.orderId}#${base64UrlEncode(JSON.stringify(pack))}`;
}
export function readBill(id: string, fragment: string): { handle: string; quote: OrderQuote; signature: Hex; fx: FxQuote } {
  if (!hexId(id) || !fragment || fragment.length > 3600) throw new Error("The checkout link is incomplete. Ask the merchant to share it again.");
  let fields: unknown;
  try { fields = JSON.parse(base64UrlDecode(fragment)); } catch { throw new Error("This checkout code is unreadable."); }
  if (!Array.isArray(fields) || fields.length !== 7) throw new Error("Invalid checkout code.");
  const [handle,merchant,amount,expiresAt,fxQuoteHash,signature,fx] = fields;
  if (typeof handle !== "string" || !handlePattern.test(handle) || typeof merchant !== "string" || !isAddress(merchant) || typeof amount !== "string" || !/^\d{1,30}$/.test(amount) || BigInt(amount) <= 0n || typeof expiresAt !== "string" || !/^\d{1,12}$/.test(expiresAt) || !hexId(fxQuoteHash) || typeof signature !== "string" || !/^0x[0-9a-f]{130}$/i.test(signature) || !fx || typeof fx !== "object" || !["quoteId","ngn","rate","usd","quotedAt","expiresAt","source"].every((key) => typeof fx[key] === "string") || !validBill(fx.ngn)) throw new Error("Invalid checkout details.");
  return { handle, quote:{orderId:id,merchant,amount,expiresAt,fxQuoteHash}, signature:signature as Hex, fx };
}

export function receiptPath(id: string, fx?: FxQuote, byOrder = false) { const params = new URLSearchParams(); if (byOrder) params.set("by","order"); if (fx) params.set("fx",base64UrlEncode(JSON.stringify(fx))); return `/receipt/${id}${params.size ? `?${params}` : ""}`; }
