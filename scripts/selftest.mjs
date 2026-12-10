import fs from "node:fs";
import path from "node:path";
import { keccak256, toHex } from "viem";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { sha256 } from "@noble/hashes/sha2.js";

let passed = 0;
function check(name, condition) {
  if (!condition) throw new Error(`FAILED: ${name}`);
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

function canonicalJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  return `{${Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
    .join(",")}}`;
}

const receipt = {
  version: "kova-receipt/1",
  amount: "10.000000",
  merchant: { handle: "lagoscoffee", name: "Lagos Artisan Coffee Ltd" },
  fx: null,
};
const reordered = {
  fx: null,
  merchant: { name: "Lagos Artisan Coffee Ltd", handle: "lagoscoffee" },
  amount: "10.000000",
  version: "kova-receipt/1",
};
check("canonical JSON is key-order independent", canonicalJson(receipt) === canonicalJson(reordered));

const context = new TextEncoder().encode("kova-receipt-v1");
const keypair = ml_dsa65.keygen();
check("ML-DSA-65 public key is 1952 bytes", keypair.publicKey.length === 1952);
check("ML-DSA-65 secret key is 4032 bytes", keypair.secretKey.length === 4032);

const bytes = sha256(new TextEncoder().encode(canonicalJson(receipt)));
const signature = ml_dsa65.sign(bytes, keypair.secretKey, { context });
check("ML-DSA-65 receipt verifies", ml_dsa65.verify(signature, bytes, keypair.publicKey, { context }));

const tampered = sha256(
  new TextEncoder().encode(canonicalJson({ ...receipt, amount: "999.000000" })),
);
check("ML-DSA-65 rejects a tampered receipt", !ml_dsa65.verify(signature, tampered, keypair.publicKey, { context }));

const linkDrop = JSON.parse(fs.readFileSync(path.join("lib", "abi", "KovaLinkDrop.json"), "utf8"));
const checkout = JSON.parse(fs.readFileSync(path.join("lib", "abi", "KovaCheckout.json"), "utf8"));
const functionByName = (artifact, name) =>
  artifact.abi.find((item) => item.type === "function" && item.name === name);
check("link drop ABI exposes refundWithSignature", Boolean(functionByName(linkDrop, "refundWithSignature")));
check(
  "createWithAuthorization takes 10 arguments",
  functionByName(linkDrop, "createWithAuthorization")?.inputs.length === 10,
);
check(
  "payWithAuthorization takes 8 arguments",
  functionByName(checkout, "payWithAuthorization")?.inputs.length === 8,
);

const secret = toHex(new Uint8Array(32).fill(7));
check("claim secret hash is keccak256(bytes32)", keccak256(secret).length === 66);

console.log("");
console.log(`PASS ${passed} checks`);
