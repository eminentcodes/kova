import fs from "node:fs";
import path from "node:path";
import { formatEther, isAddress, zeroAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { AEVUM_RPC, TUSD8_ADDRESS, aevum, art, gasFundingHelp, readClient, signerClient } from "../scripts/aevum.mjs";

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

if (fs.existsSync(path.join(process.cwd(),"deployments","aevum.json")) || ["REGISTRY","CHECKOUT","LINKDROP"].some(role=>{const value=process.env[`NEXT_PUBLIC_${role}_ADDRESS`];return value && value.toLowerCase()!==zeroAddress;})) throw new Error("Deployment information already exists. Verify the existing contracts before deploying again.");
if (!quoteSignerKey || ![quoteSigner,treasury,relayer].every(address=>isAddress(address) && address.toLowerCase()!==zeroAddress)) throw new Error("A signing key and nonzero signer, treasury and relayer addresses are required.");
if (quoteSigner.toLowerCase()!==privateKeyToAccount(quoteSignerKey.startsWith("0x")?quoteSignerKey:`0x${quoteSignerKey}`).address.toLowerCase() || relayer.toLowerCase()!==privateKeyToAccount(relayerKey.startsWith("0x")?relayerKey:`0x${relayerKey}`).address.toLowerCase()) throw new Error("The configured role addresses must match their signing wallets.");
if (Number(process.env.NEXT_PUBLIC_CHAIN_ID || aevum.id)!==aevum.id || await publicClient.getChainId()!==aevum.id) throw new Error("Refusing to deploy outside QDay Aevum testnet (44005).");
if (process.env.NEXT_PUBLIC_TUSD8_ADDRESS && process.env.NEXT_PUBLIC_TUSD8_ADDRESS.toLowerCase()!==TUSD8_ADDRESS.toLowerCase()) throw new Error("The configured token is not Aevum tUSD8.");
const balance = await publicClient.getBalance({ address: account.address });
console.log(`Deployer: ${account.address}`);
console.log(`Balance: ${formatEther(balance)} tQDAY`);
console.log(`Network: Aevum testnet (${aevum.id})`);
if (balance === 0n) {
  console.error(`No tQDAY. No transaction was sent.\n${gasFundingHelp(account.address)}`);
  process.exit(1);
}

const tokenCode=await publicClient.getBytecode({address:TUSD8_ADDRESS});
if (!tokenCode || tokenCode==="0x") throw new Error("Aevum tUSD8 has no deployed bytecode. No transaction was sent.");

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
const setup=await publicClient.waitForTransactionReceipt({ hash: setRelayerHash });
if (setup.status!=="success" || (await publicClient.readContract({address:linkDrop,abi:art("KovaLinkDrop").abi,functionName:"claimRelayer"})).toLowerCase()!==relayer.toLowerCase()) throw new Error(`Relayer setup was not confirmed: ${setRelayerHash}`);

const deployment = {
  chainId: aevum.id,
  rpc: new URL(AEVUM_RPC).origin,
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
