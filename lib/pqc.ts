import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { toHex, type Hex } from "viem";
import { canonicalJson } from "./format";
import type { Receipt, SealedReceipt } from "./types";

export const PQC_CONTEXT = new TextEncoder().encode("kova-receipt-v1");

export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof btoa === "function") {
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
  }
  return Buffer.from(bytes).toString("base64");
}

export function base64ToBytes(value: string): Uint8Array {
  if (typeof atob === "function") {
    const binary = atob(value);
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  }
  return new Uint8Array(Buffer.from(value, "base64"));
}

export function hashReceipt(receipt: Receipt): { canonical: string; bytes: Uint8Array; hash: Hex } {
  const canonical = canonicalJson(receipt);
  const bytes = sha256(new TextEncoder().encode(canonical));
  return { canonical, bytes, hash: toHex(bytes) };
}

export function verifySealedReceipt(
  sealed: SealedReceipt,
  expectedPublicKey?: string,
): boolean {
  try {
    if (expectedPublicKey && sealed.publicKey !== expectedPublicKey) return false;
    const { bytes, hash } = hashReceipt(sealed.receipt);
    if (hash.toLowerCase() !== sealed.receiptHash.toLowerCase()) return false;
    const signature = base64ToBytes(sealed.signature);
    const publicKey = base64ToBytes(sealed.publicKey);
    return ml_dsa65.verify(signature, bytes, publicKey, { context: PQC_CONTEXT });
  } catch {
    return false;
  }
}
