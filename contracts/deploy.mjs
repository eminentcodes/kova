import fs from "node:fs";
import path from "node:path";
import { formatEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { AEVUM_RPC, TUSD8_ADDRESS, aevum, art, readClient, signerClient } from "../scripts/aevum.mjs";

const operatorKey = process.env.OPERATOR_PRIVATE_KEY || process.env.DEPLOYER_PRIVATE_KEY;
if (!operatorKey) {
  console.error("Missing OPERATOR_PRIVATE_KEY. Run: npm run keys");
  process.exit(1);
}

const quoteSignerKey = process.env.QUOTE_SIGNER_PRIVATE_KEY;
const relayerKey = process.env.RELAYER_PRIVATE_KEY || operatorKey;
const { account, client: wallet } = signerClient(operatorKey);
const quoteSigner = process.env.QUOTE_SIGNER_ADDRESS || (quoteSignerKey ? privateKeyToAccount(quoteSignerKey.startsWith("0x") ? quoteSignerKey : `0x${quoteSignerKey}`).address : undefined);
const relayer = process.env.RELAYER_ADDRESS || privateKeyToAccount(relayerKey.startsWith("0x") ? relayerKey : `0x${relayerKey}`).address;
const treasury = process.env.TREASURY_ADDRESS || account.address;
const publicClient = readClient();

if (!quoteSigner) {
  console.error("Missing quote signer. Run: npm run keys");
  process.exit(1);
}

const balance = await publicClient.getBalance({ address: account.address });
console.log(`Deployer: ${account.address}`);
console.log(`Balance: ${formatEther(balance)} tQDAY`);
console.log(`RPC: ${AEVUM_RPC}`);
if (balance === 0n) {
  console.error("Deployer has no tQDAY. Fund it at https://faucet.qday.info/en and run this again.");
  process.exit(1);
}

async function deploy(name, args) {
  const artifact = art(name);
  const hash = await wallet.deployContract({
    account,
    chain: aevum,
    abi: artifact.abi,
    bytecode: artifact.bytecode,
    args,
    type: "legacy",
  });
  console.log(`${name} tx: ${hash}`);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success" || !receipt.contractAddress) {
    throw new Error(`${name} deployment failed: ${hash}`);
  }
  console.log(`${name}: ${receipt.contractAddress}`);
  return receipt;
}

const registryReceipt = await deploy("KovaRegistry", [account.address]);
const registry = registryReceipt.contractAddress;

const checkoutReceipt = await deploy("KovaCheckout", [
  TUSD8_ADDRESS,
  registry,
  treasury,
  quoteSigner,
  50n,
]);
const checkout = checkoutReceipt.contractAddress;

const linkDropReceipt = await deploy("KovaLinkDrop", [TUSD8_ADDRESS]);
const linkDrop = linkDropReceipt.contractAddress;

const setRelayerHash = await wallet.writeContract({
  account,
  chain: aevum,
  address: linkDrop,
  abi: art("KovaLinkDrop").abi,
  functionName: "setClaimRelayer",
  args: [relayer],
  type: "legacy",
});
await publicClient.waitForTransactionReceipt({ hash: setRelayerHash });

const deployment = {
  chainId: aevum.id,
  rpc: AEVUM_RPC,
  tusd8: TUSD8_ADDRESS,
  registry,
  checkout,
  linkDrop,
  deployBlock: Number(registryReceipt.blockNumber),
  deployer: account.address,
  relayer,
  quoteSigner,
  treasury,
  deployedAt: new Date().toISOString(),
};

fs.mkdirSync(path.join(process.cwd(), "deployments"), { recursive: true });
fs.writeFileSync(
  path.join(process.cwd(), "deployments", "aevum.json"),
  JSON.stringify(deployment, null, 2),
);

const envPath = path.join(process.cwd(), ".env.local");
const existing = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8").split(/\r?\n/) : [];
const updates = {
  NEXT_PUBLIC_REGISTRY_ADDRESS: registry,
  NEXT_PUBLIC_CHECKOUT_ADDRESS: checkout,
  NEXT_PUBLIC_LINKDROP_ADDRESS: linkDrop,
  NEXT_PUBLIC_DEPLOY_BLOCK: String(deployment.deployBlock),
  NEXT_PUBLIC_QUOTE_SIGNER_ADDRESS: quoteSigner,
  RELAYER_ADDRESS: relayer,
  TREASURY_ADDRESS: treasury,
  VERIFIER_ADDRESS: account.address,
};
const updateKeys = new Set(Object.keys(updates));
const kept = existing.filter((line) => line && !updateKeys.has(line.split("=")[0]));
const next = [...kept, ...Object.entries(updates).map(([key, value]) => `${key}=${value}`)].join("\n") + "\n";
fs.writeFileSync(envPath, next);

console.log("");
console.log("Deployment written to deployments/aevum.json");
console.log("Add these to Vercel or keep them in .env.local:");
for (const [key, value] of Object.entries(updates)) console.log(`${key}=${value}`);
console.log("");
console.log(`Explorer: https://explorer-test.qday.info/address/${checkout}`);