import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { toHex } from "viem";
import { bytesToBase64, base64ToBytes, hashReceipt, PQC_CONTEXT } from "../pqc";
import type { Receipt, SealedReceipt } from "../types";

export function getPqcKeyId(): string {
  return process.env.PQC_KEY_ID || "kova-2026-12";
}

export function getPqcPublicKey(): string {
  const publicKey = process.env.PQC_PUBLIC_KEY_BASE64;
  if (!publicKey) throw new Error("Missing PQC_PUBLIC_KEY_BASE64. Run: npm run keys");
  return publicKey;
}

export function getPqcPublicInfo() {
  return {
    algorithm: "ML-DSA-65" as const,
    keyId: getPqcKeyId(),
    publicKey: getPqcPublicKey(),
    context: "kova-receipt-v1",
  };
}

export function sealReceipt(receipt: Receipt): SealedReceipt {
  const secretKey = process.env.PQC_SECRET_KEY_BASE64;
  if (!secretKey) throw new Error("Missing PQC_SECRET_KEY_BASE64. Run: npm run keys");
  const publicKey = getPqcPublicKey();
  const { bytes, hash } = hashReceipt(receipt);
  const signature = ml_dsa65.sign(bytes, base64ToBytes(secretKey), { context: PQC_CONTEXT });
  return {
    receipt,
    receiptHash: toHex(bytes),
    signature: bytesToBase64(signature),
    publicKey,
    keyId: getPqcKeyId(),
    algorithm: "ML-DSA-65",
  };
}
