import fs from "node:fs";
import path from "node:path";
import { formatEther, keccak256, toHex } from "viem";
import { art, readClient, signerClient } from "./aevum.mjs";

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
const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
const registry = deployment.registry;
const registryArtifact = art("KovaRegistry");
const { account, client: wallet } = signerClient(operatorKey);
const publicClient = readClient();

const merchants = [
  {
    handle: "lagoscoffee",
    name: "Test fixture: Lagos coffee",
    payout: process.env.DEMO_MERCHANT_1_ADDRESS,
  },
  {
    handle: "adasstudio",
    name: "Test fixture: Ada’s studio",
    payout: process.env.DEMO_MERCHANT_2_ADDRESS,
  },
  {
    handle: "mushinfresh",
    name: "Test fixture: Mushin foods",
    payout: process.env.DEMO_MERCHANT_3_ADDRESS,
  },
];

for (const merchant of merchants) {
  if (!merchant.payout) {
    console.error(`Missing payout address for @${merchant.handle}. Run: npm run keys`);
    process.exit(1);
  }
}

const gas = await publicClient.getBalance({ address: account.address });
console.log(`Verifier: ${account.address}`);
console.log(`Balance: ${formatEther(gas)} tQDAY`);
console.log(`Registry: ${registry}`);
if (gas === 0n) {
  console.error("The verifier has no tQDAY. Fund it at https://faucet.qday.info/en");
  process.exit(1);
}

for (const merchant of merchants) {
  const handleHash = keccak256(toHex(merchant.handle));
  const before = await publicClient.readContract({
    address: registry,
    abi: registryArtifact.abi,
    functionName: "merchantOf",
    args: [handleHash],
  });

  if (before.owner === "0x0000000000000000000000000000000000000000") {
    const hash = await wallet.writeContract({
      account,
      address: registry,
      abi: registryArtifact.abi,
      functionName: "register",
      args: [
        handleHash,
        merchant.payout,
        merchant.handle,
        merchant.name,
        "",
      ],
      type: "legacy",
    });
    console.log(`@${merchant.handle} register: ${hash}`);
    await publicClient.waitForTransactionReceipt({ hash });
  } else if (before.payout.toLowerCase() !== merchant.payout.toLowerCase() || before.owner.toLowerCase() !== account.address.toLowerCase()) {
    console.warn(
      `@${merchant.handle} already exists with payout ${before.payout}; leaving it unchanged.`,
    );
    continue;
  }

  const current = await publicClient.readContract({
    address: registry,
    abi: registryArtifact.abi,
    functionName: "merchantOf",
    args: [handleHash],
  });
  if (!current.verified) {
    const hash = await wallet.writeContract({
      account,
      address: registry,
      abi: registryArtifact.abi,
      functionName: "verify",
      args: [handleHash, true],
      type: "legacy",
    });
    console.log(`@${merchant.handle} verify: ${hash}`);
    await publicClient.waitForTransactionReceipt({ hash });
  }
  console.log(`@${merchant.handle} -> ${merchant.name} (${merchant.payout}) verified`);
}

console.log("");
console.log("Demo merchants are registered and verified.");
