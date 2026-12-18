import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { getMeta, setMeta, withTransaction } from "./db";

export const PQC_ALGORITHM = "ML-DSA-65";
export const PQC_SPEC = "NIST FIPS 204";
export const PQC_CONTEXT_LABEL = "kova-receipt-v1";
export const PQC_CONTEXT = new TextEncoder().encode(PQC_CONTEXT_LABEL);

const PUBLIC_KEY_BYTES = 1952;
const SECRET_KEY_BYTES = 4032;
const DEFAULT_KEY_ID = "kova-2026-12";

export interface PqcKeys {
  keyId: string;
  publicKey: Uint8Array;
  secretKey: Uint8Array;
}

export interface PqcPublicInfo {
  algorithm: string;
  spec: string;
  keyId: string;
  publicKey: string;
  publicKeyEncoding: "base64";
  context: string;
  canonicalization: string;
}

export function bytesToBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64");
}

export function base64ToBytes(value: string): Uint8Array {
  return new Uint8Array(Buffer.from(value, "base64"));
}

function decodeKey(value: string, expectedLength: number, label: string): Uint8Array {
  const bytes = base64ToBytes(value.trim());
  if (bytes.length !== expectedLength) {
    throw new Error(`${label} must decode to ${expectedLength} bytes, got ${bytes.length}`);
  }
  return bytes;
}

function keysFromEnv(): PqcKeys | null {
  const publicRaw = process.env.PQC_PUBLIC_KEY_BASE64?.trim();
  const secretRaw = process.env.PQC_SECRET_KEY_BASE64?.trim();
  if (!publicRaw && !secretRaw) return null;
  if (!publicRaw || !secretRaw) {
    throw new Error("Set both PQC_PUBLIC_KEY_BASE64 and PQC_SECRET_KEY_BASE64, or leave both empty");
  }
  return {
    keyId: process.env.PQC_KEY_ID?.trim() || DEFAULT_KEY_ID,
    publicKey: decodeKey(publicRaw, PUBLIC_KEY_BYTES, "PQC_PUBLIC_KEY_BASE64"),
    secretKey: decodeKey(secretRaw, SECRET_KEY_BYTES, "PQC_SECRET_KEY_BASE64"),
  };
}

function keysFromMeta(): PqcKeys | null {
  const publicRaw = getMeta("pqc_public_key");
  const secretRaw = getMeta("pqc_secret_key");
  if (!publicRaw || !secretRaw) return null;
  return {
    keyId: getMeta("pqc_key_id") || process.env.PQC_KEY_ID?.trim() || DEFAULT_KEY_ID,
    publicKey: decodeKey(publicRaw, PUBLIC_KEY_BYTES, "stored PQC public key"),
    secretKey: decodeKey(secretRaw, SECRET_KEY_BYTES, "stored PQC secret key"),
  };
}

/**
 * Resolve the active receipt signing keypair. Keys in environment variables take
 * precedence; otherwise a keypair is generated once and stored in the meta table
 * so local demos work with zero setup.
 */
export function ensurePqcKeys(): PqcKeys {
  const fromEnv = keysFromEnv();
  if (fromEnv) return fromEnv;
  const existing = keysFromMeta();
  if (existing) return existing;
  return withTransaction(() => {
    const raced = keysFromMeta();
    if (raced) return raced;
    const generated = ml_dsa65.keygen();
    const keys: PqcKeys = {
      keyId: process.env.PQC_KEY_ID?.trim() || DEFAULT_KEY_ID,
      publicKey: generated.publicKey,
      secretKey: generated.secretKey,
    };
    setMeta("pqc_public_key", bytesToBase64(keys.publicKey));
    setMeta("pqc_secret_key", bytesToBase64(keys.secretKey));
    setMeta("pqc_key_id", keys.keyId);
    return keys;
  });
}

export function getPqcPublicInfo(): PqcPublicInfo {
  const keys = ensurePqcKeys();
  return {
    algorithm: PQC_ALGORITHM,
    spec: PQC_SPEC,
    keyId: keys.keyId,
    publicKey: bytesToBase64(keys.publicKey),
    publicKeyEncoding: "base64",
    context: PQC_CONTEXT_LABEL,
    canonicalization: "sorted-key JSON (UTF-8)",
  };
}

export function signCanonicalPayload(canonical: string): {
  signature: string;
  algorithm: string;
  keyId: string;
} {
  const keys = ensurePqcKeys();
  const message = new TextEncoder().encode(canonical);
  const signature = ml_dsa65.sign(message, keys.secretKey, { context: PQC_CONTEXT });
  return {
    signature: bytesToBase64(signature),
    algorithm: PQC_ALGORITHM,
    keyId: keys.keyId,
  };
}

export function verifyCanonicalPayload(canonical: string, signatureBase64: string): boolean {
  try {
    const keys = ensurePqcKeys();
    const signature = base64ToBytes(signatureBase64);
    const message = new TextEncoder().encode(canonical);
    return ml_dsa65.verify(signature, message, keys.publicKey, { context: PQC_CONTEXT });
  } catch {
    return false;
  }
}
