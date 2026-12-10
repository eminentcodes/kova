import fs from "node:fs";
import path from "node:path";
import { keccak256, toHex } from "viem";
import { art, readClient, signerClient } from "./aevum.mjs";

const handle = process.argv[2]?.trim().toLowerCase().replace(/^@/, "");
const status = process.argv[3] !== "false";
if (!handle || !/^[a-z0-9_]{3,32}$/.test(handle)) {
  console.error("Usage: npm run verify-merchant -- <handle> [true|false]");
  process.exit(1);
}

const operatorKey = process.env.OPERATOR_PRIVATE_KEY;
if (!operatorKey) {
  console.error("Missing OPERATOR_PRIVATE_KEY. Run: npm run keys");
  process.exit(1);
}

const deploymentPath = path.join(process.cwd(), "deployments", "aevum.json");
if (!fs.existsSync(deploymentPath)) {
  console.error("Missing deployments/aevum.json. Run: npm run deploy");
  process.exit(1);
}
const { registry } = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
const registryArtifact = art("KovaRegistry");
const { account, client: wallet } = signerClient(operatorKey);
const publicClient = readClient();
const handleHash = keccak256(toHex(handle));

const merchant = await publicClient.readContract({
  address: registry,
  abi: registryArtifact.abi,
  functionName: "merchantOf",
  args: [handleHash],
});
if (merchant.owner === "0x0000000000000000000000000000000000000000") {
  console.error(`No merchant registered for @${handle}.`);
  process.exit(1);
}

const hash = await wallet.writeContract({
  account,
  address: registry,
  abi: registryArtifact.abi,
  functionName: "verify",
  args: [handleHash, status],
  type: "legacy",
});
console.log(`@${handle} verification -> ${status}: ${hash}`);
await publicClient.waitForTransactionReceipt({ hash });
console.log(`Explorer: https://explorer-test.qday.info/tx/${hash}`);
