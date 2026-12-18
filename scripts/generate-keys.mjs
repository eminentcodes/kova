import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";

const keyId = process.env.PQC_KEY_ID?.trim() || "kova-2026-12";
const { publicKey, secretKey } = ml_dsa65.keygen();

console.log("# Add these lines to .env.local and your deployment environment.");
console.log(`PQC_KEY_ID=${keyId}`);
console.log(`PQC_PUBLIC_KEY_BASE64=${Buffer.from(publicKey).toString("base64")}`);
console.log(`PQC_SECRET_KEY_BASE64=${Buffer.from(secretKey).toString("base64")}`);
console.log(`# ML-DSA-65 key sizes: public=${publicKey.length} bytes, secret=${secretKey.length} bytes`);
