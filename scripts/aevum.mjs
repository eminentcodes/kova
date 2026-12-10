import fs from "node:fs";
import { createPublicClient, createWalletClient, defineChain, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";

export const AEVUM_RPC = process.env.NEXT_PUBLIC_RPC_URL || "https://rpc-test.qday.info";
export const TUSD8_ADDRESS = "0x456569838f1d43009A91ebA4263147Afd7233483";

export function gasFundingHelp(address) {
  return [
    "Aevum network fees need native tQDAY, not tUSD8.",
    "Builder Challenge participants: join https://discord.gg/bYPhjmrSfK, verify in #verify, then run:",
    `/faucet ${address}`,
    "The Discord claim needs no wallet connection or mainnet balance.",
    "Web faucet (wallet connection required): https://faucet.qday.info/en",
  ].join("\n");
}

export const aevum = defineChain({
  id: 44005,
  name: "QDay Aevum Testnet",
  nativeCurrency: { name: "Test QDAY", symbol: "tQDAY", decimals: 18 },
  rpcUrls: { default: { http: [AEVUM_RPC] } },
  blockExplorers: { default: { name: "Aevum Explorer", url: "https://explorer-test.qday.info" } },
  contracts: { multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" } },
  testnet: true,
});

export function readClient() {
  return createPublicClient({ chain: aevum, transport: http(AEVUM_RPC, { timeout: 30_000, retryCount: 1 }) });
}

export function signerClient(privateKey) {
  const key = privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`;
  const account = privateKeyToAccount(key);
  const client = createWalletClient({ account, chain: aevum, transport: http(AEVUM_RPC, { timeout: 30_000, retryCount: 1 }) });
  return { account, client };
}

export function art(name) {
  const file = new URL(`../contracts/out/${name}.json`, import.meta.url);
  return JSON.parse(fs.readFileSync(file, "utf8"));
}
