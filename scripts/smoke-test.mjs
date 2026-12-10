import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import {
  encodeAbiParameters,
  formatEther,
  formatUnits,
  keccak256,
  parseSignature,
  parseUnits,
  toHex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { TUSD8_ADDRESS, art, readClient, signerClient } from "./aevum.mjs";

const dryRun = process.argv.includes("--dry-run");
const deploymentPath = path.join(process.cwd(), "deployments", "aevum.json");
if (!fs.existsSync(deploymentPath)) {
  console.error("Missing deployments/aevum.json. Run: npm run deploy");
  process.exit(1);
}
const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));

const required = [
  "OPERATOR_PRIVATE_KEY",
  "RELAYER_PRIVATE_KEY",
  "QUOTE_SIGNER_PRIVATE_KEY",
  "DEMO_PAYER_PRIVATE_KEY",
  "DEMO_SENDER_PRIVATE_KEY",
  "DEMO_RECIPIENT_PRIVATE_KEY",
  "PQC_SECRET_KEY_BASE64",
  "PQC_PUBLIC_KEY_BASE64",
];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing ${key}. Run: npm run keys`);
    process.exit(1);
  }
}

const publicClient = readClient();
const registryArtifact = art("KovaRegistry");
const checkoutArtifact = art("KovaCheckout");
const linkDropArtifact = art("KovaLinkDrop");

const { account: relayer, client: relayerWallet } = signerClient(process.env.RELAYER_PRIVATE_KEY);
const operator = privateKeyToAccount(process.env.OPERATOR_PRIVATE_KEY);
const quoteSigner = privateKeyToAccount(process.env.QUOTE_SIGNER_PRIVATE_KEY);
const payer = privateKeyToAccount(process.env.DEMO_PAYER_PRIVATE_KEY);
const sender = privateKeyToAccount(process.env.DEMO_SENDER_PRIVATE_KEY);
const recipient = privateKeyToAccount(process.env.DEMO_RECIPIENT_PRIVATE_KEY);

const erc20 = [
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "a", type: "address" }], outputs: [{ type: "uint256" }] },
];

async function usdBalance(address) {
  return publicClient.readContract({
    address: TUSD8_ADDRESS,
    abi: erc20,
    functionName: "balanceOf",
    args: [address],
  });
}

const checkoutDomain = {
  name: "KovaCheckout",
  version: "1",
  chainId: deployment.chainId,
  verifyingContract: deployment.checkout,
};
const tusd8Domain = {
  name: "tUSD8",
  version: "2",
  chainId: deployment.chainId,
  verifyingContract: TUSD8_ADDRESS,
};
const orderQuoteTypes = {
  OrderQuote: [
    { name: "orderId", type: "bytes32" },
    { name: "merchant", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "expiresAt", type: "uint64" },
    { name: "fxQuoteHash", type: "bytes32" },
  ],
};
const authorizationTypes = {
  ReceiveWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
};
const claimTypes = {
  Claim: [
    { name: "dropId", type: "bytes32" },
    { name: "secretHash", type: "bytes32" },
    { name: "recipient", type: "address" },
    { name: "validUntil", type: "uint64" },
  ],
};
const linkDropDomain = {
  name: "KovaLinkDrop",
  version: "1",
  chainId: deployment.chainId,
  verifyingContract: deployment.linkDrop,
};

function nonceFor(verifyingContract, id) {
  return keccak256(
    encodeAbiParameters(
      [{ type: "address" }, { type: "bytes32" }],
      [verifyingContract, id],
    ),
  );
}

function split(signature) {
  const parsed = parseSignature(signature);
  return {
    v: Number(parsed.v ?? 27n + BigInt(parsed.yParity ?? 0)),
    r: parsed.r,
    s: parsed.s,
  };
}

async function send(label, request) {
  const hash = await relayerWallet.writeContract({
    ...request,
    account: relayer,
    type: "legacy",
  });
  console.log(`${label}: ${hash}`);
  const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 120_000 });
  if (receipt.status !== "success") throw new Error(`${label} reverted: ${hash}`);
  return { hash, receipt };
}

function canonicalJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  return `{${Object.keys(value)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
    .join(",")}}`;
}

const merchantHash = keccak256(toHex("lagoscoffee"));
const merchant = await publicClient.readContract({
  address: deployment.registry,
  abi: registryArtifact.abi,
  functionName: "merchantOf",
  args: [merchantHash],
});
if (merchant.owner === "0x0000000000000000000000000000000000000000") {
  console.error("Merchant @lagoscoffee is not registered. Run: npm run seed");
  process.exit(1);
}
if (!merchant.verified) {
  console.error("Merchant @lagoscoffee is not verified. Run: npm run seed");
  process.exit(1);
}

const operatorGas = await publicClient.getBalance({ address: operator.address });
const relayerGas = await publicClient.getBalance({ address: relayer.address });
const payerUsd = await usdBalance(payer.address);
const senderUsd = await usdBalance(sender.address);

console.log("Kova core smoke test");
console.log(`Chain:      ${deployment.chainId}`);
console.log(`Checkout:   ${deployment.checkout}`);
console.log(`LinkDrop:   ${deployment.linkDrop}`);
console.log(`Merchant:   @${merchant.handle} (${merchant.name})`);
console.log(`Operator:   ${formatEther(operatorGas)} tQDAY`);
console.log(`Relayer:    ${formatEther(relayerGas)} tQDAY`);
console.log(`Payer:      ${formatUnits(payerUsd, 6)} tUSD8, ${payer.address}`);
console.log(`Sender:     ${formatUnits(senderUsd, 6)} tUSD8, ${sender.address}`);
console.log(`Recipient:  ${recipient.address} (needs no gas)`);

const minPayer = parseUnits(process.env.SMOKE_PAYER_USD || "10", 6);
const minSender = parseUnits(process.env.SMOKE_SENDER_USD || "20", 6);
const problems = [];
if (relayerGas === 0n) problems.push("Relayer has no tQDAY for gas.");
if (operatorGas === 0n) problems.push("Operator has no tQDAY.");
if (payerUsd < minPayer) problems.push(`Payer needs at least ${formatUnits(minPayer, 6)} tUSD8.`);
if (senderUsd < minSender) problems.push(`Sender needs at least ${formatUnits(minSender, 6)} tUSD8.`);

if (problems.length) {
  for (const problem of problems) console.error(`- ${problem}`);
  console.error("Run: npm run fund-demo (after funding the operator from the QDAY faucet)");
  process.exit(2);
}

if (dryRun) {
  console.log("");
  console.log("Dry run passed. Balances and contracts are ready.");
  process.exit(0);
}

const now = Math.floor(Date.now() / 1000);
const checkoutAmount = parseUnits("10", 6);
const orderId = toHex(randomBytes(32));
const quote = {
  orderId,
  merchant: merchant.payout,
  amount: checkoutAmount,
  expiresAt: BigInt(now + 600),
  fxQuoteHash: keccak256(toHex(`kova-smoke:${orderId}`)),
};
const quoteSignature = await quoteSigner.signTypedData({
  domain: checkoutDomain,
  types: orderQuoteTypes,
  primaryType: "OrderQuote",
  message: quote,
});
const validAfter = 0n;
const validBefore = BigInt(now + 600);
const paymentNonce = nonceFor(deployment.checkout, orderId);
const paymentSignature = await payer.signTypedData({
  domain: tusd8Domain,
  types: authorizationTypes,
  primaryType: "ReceiveWithAuthorization",
  message: {
    from: payer.address,
    to: deployment.checkout,
    value: checkoutAmount,
    validAfter,
    validBefore,
    nonce: paymentNonce,
  },
});
const paymentSig = split(paymentSignature);
const payment = await send("checkout pay", {
  address: deployment.checkout,
  abi: checkoutArtifact.abi,
  functionName: "payWithAuthorization",
  args: [
    quote,
    quoteSignature,
    payer.address,
    validAfter,
    validBefore,
    paymentSig.v,
    paymentSig.r,
    paymentSig.s,
  ],
});

const paymentRecord = await publicClient.readContract({
  address: deployment.checkout,
  abi: checkoutArtifact.abi,
  functionName: "paymentOf",
  args: [orderId],
});
const paidPayer = paymentRecord.payer ?? paymentRecord[0];
if (paidPayer.toLowerCase() !== payer.address.toLowerCase()) {
  throw new Error("Checkout payment was not recorded for the payer.");
}

const dropAmount = parseUnits("20", 6);
const dropId = toHex(randomBytes(32));
const secret = toHex(randomBytes(32));
const secretHash = keccak256(secret);
const dropExpiry = BigInt(now + 3600);
const dropNonce = nonceFor(deployment.linkDrop, dropId);
const dropSignature = await sender.signTypedData({
  domain: tusd8Domain,
  types: authorizationTypes,
  primaryType: "ReceiveWithAuthorization",
  message: {
    from: sender.address,
    to: deployment.linkDrop,
    value: dropAmount,
    validAfter,
    validBefore: BigInt(now + 900),
    nonce: dropNonce,
  },
});
const dropSig = split(dropSignature);
await send("link drop create", {
  address: deployment.linkDrop,
  abi: linkDropArtifact.abi,
  functionName: "createWithAuthorization",
  args: [
    dropId,
    sender.address,
    dropAmount,
    dropExpiry,
    secretHash,
    validAfter,
    BigInt(now + 900),
    dropSig.v,
    dropSig.r,
    dropSig.s,
  ],
});
const claimValidUntil = BigInt(Math.min(now + 600, Number(dropExpiry)));
const claimSignature = await recipient.signTypedData({
  domain: linkDropDomain,
  types: claimTypes,
  primaryType: "Claim",
  message: {
    dropId,
    secretHash,
    recipient: recipient.address,
    validUntil: claimValidUntil,
  },
});
await send("link drop claim", {
  address: deployment.linkDrop,
  abi: linkDropArtifact.abi,
  functionName: "claimWithSignature",
  args: [dropId, secret, recipient.address, claimValidUntil, claimSignature],
});

const dropRecord = await publicClient.readContract({
  address: deployment.linkDrop,
  abi: linkDropArtifact.abi,
  functionName: "drops",
  args: [dropId],
});
const claimed = dropRecord.claimed ?? dropRecord[4];
if (!claimed) throw new Error("Link drop was not claimed.");

const feeBps = await publicClient.readContract({
  address: deployment.checkout,
  abi: checkoutArtifact.abi,
  functionName: "feeBps",
});
const fee = (checkoutAmount * feeBps) / 10_000n;
const paidAt = Number(paymentRecord.paidAt ?? paymentRecord[3] ?? now);

const receipt = {
  version: "kova-receipt/1",
  chainId: deployment.chainId,
  checkout: deployment.checkout,
  txHash: payment.hash,
  blockNumber: Number(payment.receipt.blockNumber),
  orderId,
  merchant: { handle: merchant.handle, name: merchant.name, payout: merchant.payout },
  payer: payer.address,
  amount: formatUnits(checkoutAmount, 6),
  fee: formatUnits(fee, 6),
  net: formatUnits(checkoutAmount - fee, 6),
  currency: "tUSD8",
  fx: null,
  paidAt: new Date(paidAt * 1000).toISOString(),
};
const context = new TextEncoder().encode("kova-receipt-v1");
const receiptBytes = sha256(new TextEncoder().encode(canonicalJson(receipt)));
const pqcSecret = Buffer.from(process.env.PQC_SECRET_KEY_BASE64, "base64");
const pqcPublic = Buffer.from(process.env.PQC_PUBLIC_KEY_BASE64, "base64");
const receiptSignature = ml_dsa65.sign(receiptBytes, pqcSecret, { context });
if (!ml_dsa65.verify(receiptSignature, receiptBytes, pqcPublic, { context })) {
  throw new Error("PQC receipt signature did not verify.");
}
const tampered = { ...receipt, amount: "999.000000" };
const tamperedBytes = sha256(new TextEncoder().encode(canonicalJson(tampered)));
if (ml_dsa65.verify(receiptSignature, tamperedBytes, pqcPublic, { context })) {
  throw new Error("PQC receipt verification accepted a tampered receipt.");
}

console.log("");
console.log("PASS");
console.log(`Checkout tx:  https://explorer-test.qday.info/tx/${payment.hash}`);
console.log(`Merchant net: ${formatUnits(checkoutAmount - fee, 6)} tUSD8`);
console.log(`PQC key:      ${process.env.PQC_KEY_ID}`);
console.log("PQC seal verified; tampered receipt rejected.");
