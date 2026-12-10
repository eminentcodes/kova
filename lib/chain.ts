import { createPublicClient, defineChain, http, isAddress, zeroAddress, type Address } from "viem";

export const AEVUM_RPC = process.env.NEXT_PUBLIC_RPC_URL || "https://rpc-test.qday.info";
export const CHAIN_ID = Number(process.env.NEXT_PUBLIC_CHAIN_ID || 44005);
export const TUSD8_ADDRESS = (process.env.NEXT_PUBLIC_TUSD8_ADDRESS ||
  "0x456569838f1d43009A91ebA4263147Afd7233483") as Address;
export const REGISTRY_ADDRESS = (process.env.NEXT_PUBLIC_REGISTRY_ADDRESS ||
  "0x0000000000000000000000000000000000000000") as Address;
export const CHECKOUT_ADDRESS = (process.env.NEXT_PUBLIC_CHECKOUT_ADDRESS ||
  "0x0000000000000000000000000000000000000000") as Address;
export const LINKDROP_ADDRESS = (process.env.NEXT_PUBLIC_LINKDROP_ADDRESS ||
  "0x0000000000000000000000000000000000000000") as Address;
export const QUOTE_SIGNER_ADDRESS = (process.env.NEXT_PUBLIC_QUOTE_SIGNER_ADDRESS ||
  "0x0000000000000000000000000000000000000000") as Address;
export const TUSD8_DECIMALS = 6;
export const FEE_BPS = 50n;

export const aevum = defineChain({
  id: CHAIN_ID,
  name: "QDay Aevum Testnet",
  nativeCurrency: { name: "Test QDAY", symbol: "tQDAY", decimals: 18 },
  rpcUrls: { default: { http: [AEVUM_RPC] } },
  blockExplorers: {
    default: { name: "Aevum Explorer", url: "https://explorer-test.qday.info" },
  },
  contracts: {
    multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" },
  },
  testnet: true,
});

export const publicClient = createPublicClient({
  chain: aevum,
  transport: http(AEVUM_RPC, { timeout: 20_000, retryCount: 1 }),
});

export const explorerTx = (hash: string) => `https://explorer-test.qday.info/tx/${hash}`;
export const explorerAddress = (address: string) =>
  `https://explorer-test.qday.info/address/${address}`;

export const isConfigured = [REGISTRY_ADDRESS, CHECKOUT_ADDRESS].every(
  (address) => isAddress(address) && address.toLowerCase() !== zeroAddress,
);
export const hasLegacyTransfers = isAddress(LINKDROP_ADDRESS) && LINKDROP_ADDRESS.toLowerCase() !== zeroAddress;
