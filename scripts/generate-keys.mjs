import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { toHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { gasFundingHelp } from "./aevum.mjs";

const envPath = path.join(process.cwd(), ".env.local");
const existing = fs.existsSync(envPath)
  ? fs.readFileSync(envPath, "utf8").split(/\r?\n/).filter(Boolean)
  : [];

const env = new Map();
for (const line of existing) {
  if (line.startsWith("#")) continue;
  const index = line.indexOf("=");
  if (index > 0) env.set(line.slice(0, index), line.slice(index + 1));
}

function setIfMissing(key, value) {
  if (!env.get(key)) env.set(key, value);
}

function ensureAccount(keyName) {
  let privateKey = env.get(keyName);
  if (!privateKey) {
    privateKey = toHex(randomBytes(32));
    env.set(keyName, privateKey);
  }
  const normalized = privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`;
  env.set(keyName, normalized);
  const account = privateKeyToAccount(normalized);
  return { privateKey: normalized, address: account.address };
}

const operator = ensureAccount("OPERATOR_PRIVATE_KEY");
const relayer = ensureAccount("RELAYER_PRIVATE_KEY");
const quoteSigner = ensureAccount("QUOTE_SIGNER_PRIVATE_KEY");
const payer = ensureAccount("DEMO_PAYER_PRIVATE_KEY");
const sender = ensureAccount("DEMO_SENDER_PRIVATE_KEY");
const recipient = ensureAccount("DEMO_RECIPIENT_PRIVATE_KEY");
const merchant1 = ensureAccount("DEMO_MERCHANT_1_PRIVATE_KEY");
const merchant2 = ensureAccount("DEMO_MERCHANT_2_PRIVATE_KEY");
const merchant3 = ensureAccount("DEMO_MERCHANT_3_PRIVATE_KEY");

let pqcSecret = env.get("PQC_SECRET_KEY_BASE64");
let pqcPublic = env.get("PQC_PUBLIC_KEY_BASE64");
if (!pqcSecret || !pqcPublic) {
  const keypair = ml_dsa65.keygen();
  pqcSecret = Buffer.from(keypair.secretKey).toString("base64");
  pqcPublic = Buffer.from(keypair.publicKey).toString("base64");
  env.set("PQC_SECRET_KEY_BASE64", pqcSecret);
  env.set("PQC_PUBLIC_KEY_BASE64", pqcPublic);
}

setIfMissing("PQC_KEY_ID", "kova-2026-12");
setIfMissing("NEXT_PUBLIC_RPC_URL", "https://rpc-test.qday.info");
setIfMissing("NEXT_PUBLIC_CHAIN_ID", "44005");
setIfMissing("NEXT_PUBLIC_TUSD8_ADDRESS", "0x456569838f1d43009A91ebA4263147Afd7233483");
setIfMissing("RELAYER_DAILY_TX_LIMIT", "500");
setIfMissing("MAX_LINK_DROP_USD", "10000");
setIfMissing("TREASURY_ADDRESS", operator.address);
setIfMissing("VERIFIER_ADDRESS", operator.address);
env.set("RELAYER_ADDRESS", relayer.address);
env.set("NEXT_PUBLIC_QUOTE_SIGNER_ADDRESS", quoteSigner.address);
env.set("DEMO_PAYER_ADDRESS", payer.address);
env.set("DEMO_SENDER_ADDRESS", sender.address);
env.set("DEMO_RECIPIENT_ADDRESS", recipient.address);
env.set("DEMO_MERCHANT_1_ADDRESS", merchant1.address);
env.set("DEMO_MERCHANT_2_ADDRESS", merchant2.address);
env.set("DEMO_MERCHANT_3_ADDRESS", merchant3.address);

const output = [...env.entries()].map(([key, value]) => `${key}=${value}`).join("\n") + "\n";
fs.writeFileSync(envPath, output, "utf8");

const examplePath = path.join(process.cwd(), ".env.example");
if (!fs.existsSync(examplePath)) {
  const example = `# Copy to .env.local and fill in. npm run keys can generate the keys.
NEXT_PUBLIC_RPC_URL=https://rpc-test.qday.info
NEXT_PUBLIC_CHAIN_ID=44005
NEXT_PUBLIC_TUSD8_ADDRESS=0x456569838f1d43009A91ebA4263147Afd7233483
OPERATOR_PRIVATE_KEY=
RELAYER_PRIVATE_KEY=
QUOTE_SIGNER_PRIVATE_KEY=
TREASURY_ADDRESS=
VERIFIER_ADDRESS=
RELAYER_ADDRESS=
NEXT_PUBLIC_QUOTE_SIGNER_ADDRESS=
PQC_KEY_ID=kova-2026-12
PQC_PUBLIC_KEY_BASE64=
PQC_SECRET_KEY_BASE64=
RELAYER_DAILY_TX_LIMIT=500
MAX_LINK_DROP_USD=10000
DEMO_PAYER_PRIVATE_KEY=
DEMO_SENDER_PRIVATE_KEY=
DEMO_RECIPIENT_PRIVATE_KEY=
DEMO_MERCHANT_1_PRIVATE_KEY=
DEMO_MERCHANT_2_PRIVATE_KEY=
DEMO_MERCHANT_3_PRIVATE_KEY=
DEMO_PAYER_ADDRESS=
DEMO_SENDER_ADDRESS=
DEMO_RECIPIENT_ADDRESS=
DEMO_MERCHANT_1_ADDRESS=
DEMO_MERCHANT_2_ADDRESS=
DEMO_MERCHANT_3_ADDRESS=
`;
  fs.writeFileSync(examplePath, example, "utf8");
}

console.log("Keys written to .env.local (existing keys were preserved).");
console.log("");
console.log(`Operator / deployer / verifier: ${operator.address}`);
console.log(`Relayer:                        ${relayer.address}`);
console.log(`Quote signer:                   ${quoteSigner.address}`);
console.log(`Demo payer:                     ${payer.address}`);
console.log(`Demo link sender:               ${sender.address}`);
console.log(`Demo recipient:                 ${recipient.address}`);
console.log(`Merchant payouts:               ${merchant1.address}, ${merchant2.address}, ${merchant3.address}`);
console.log("");
console.log("Next:");
console.log(gasFundingHelp(operator.address));
console.log("Once the operator has tQDAY, run npm run deploy. Fund the relayer with tQDAY before accepting payments.");
