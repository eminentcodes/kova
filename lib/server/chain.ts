import {
  createWalletClient,
  decodeEventLog,
  http,
  keccak256,
  parseAbiItem,
  toHex,
  type Address,
  type Hex,
  type Log,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  AEVUM_RPC,
  CHECKOUT_ADDRESS,
  LINKDROP_ADDRESS,
  REGISTRY_ADDRESS,
  TUSD8_ADDRESS,
  aevum,
  publicClient,
} from "../chain";
import { checkoutAbi, linkDropAbi, registryAbi } from "../abi";
import type { Merchant, PaymentRecord } from "../types";

export const paymentEvent = parseAbiItem(
  "event PaymentReceived(bytes32 indexed orderId, address indexed payer, address indexed merchant, uint256 amount, uint256 fee, bytes32 fxQuoteHash, uint64 paidAt)",
);

export const linkDropCreatedEvent = parseAbiItem(
  "event LinkDropCreated(bytes32 indexed dropId, address indexed sender, uint256 amount, uint64 expiresAt, bytes32 secretHash)",
);

export const linkDropClaimedEvent = parseAbiItem(
  "event LinkDropClaimed(bytes32 indexed dropId, address indexed recipient, uint256 amount)",
);

export const linkDropRefundedEvent = parseAbiItem(
  "event LinkDropRefunded(bytes32 indexed dropId, address indexed sender, uint256 amount)",
);

export type OnchainLinkDrop = {
  dropId: Hex;
  sender: Address;
  amount: bigint;
  expiresAt: number;
  secretHash: Hex;
  claimed: boolean;
  refunded: boolean;
};

export function handleHash(handle: string): Hex {
  return keccak256(toHex(handle.trim().toLowerCase()));
}

function normalizeMerchant(value: unknown): Merchant {
  const record = value as {
    owner: Address;
    payout: Address;
    handle: string;
    name: string;
    metadataURI: string;
    verified: boolean;
  };
  return {
    owner: record.owner,
    payout: record.payout,
    handle: record.handle,
    name: record.name,
    metadataURI: record.metadataURI,
    verified: record.verified,
  };
}

export async function getMerchantByHandle(handle: string): Promise<Merchant | null> {
  const merchant = await publicClient.readContract({
    address: REGISTRY_ADDRESS,
    abi: registryAbi,
    functionName: "merchantOf",
    args: [handleHash(handle)],
  });
  const normalized = normalizeMerchant(merchant);
  return normalized.owner === "0x0000000000000000000000000000000000000000" ? null : normalized;
}

export async function getMerchantByPayout(payout: Address): Promise<Merchant | null> {
  const merchant = await publicClient.readContract({
    address: REGISTRY_ADDRESS,
    abi: registryAbi,
    functionName: "merchantByPayout",
    args: [payout],
  });
  const normalized = normalizeMerchant(merchant);
  return normalized.owner === "0x0000000000000000000000000000000000000000" ? null : normalized;
}

export async function isOrderPaid(orderId: Hex): Promise<boolean> {
  const paid = await publicClient.readContract({
    address: CHECKOUT_ADDRESS,
    abi: checkoutAbi,
    functionName: "isPaid",
    args: [orderId],
  });
  return Boolean(paid);
}

export async function getLinkDrop(dropId: Hex): Promise<OnchainLinkDrop | null> {
  const raw = (await publicClient.readContract({
    address: LINKDROP_ADDRESS,
    abi: linkDropAbi,
    functionName: "drops",
    args: [dropId],
  })) as unknown as {
    sender?: Address;
    amount?: bigint;
    expiresAt?: bigint;
    secretHash?: Hex;
    claimed?: boolean;
    refunded?: boolean;
    0?: Address;
    1?: bigint;
    2?: bigint;
    3?: Hex;
    4?: boolean;
    5?: boolean;
  };

  const sender = raw.sender ?? raw[0];
  if (!sender) return null;
  if (sender === "0x0000000000000000000000000000000000000000") return null;
  return {
    dropId,
    sender,
    amount: raw.amount ?? raw[1] ?? 0n,
    expiresAt: Number(raw.expiresAt ?? raw[2] ?? 0n),
    secretHash: raw.secretHash ?? raw[3] ?? "0x",
    claimed: raw.claimed ?? raw[4] ?? false,
    refunded: raw.refunded ?? raw[5] ?? false,
  };
}

export function linkDropStatus(drop: OnchainLinkDrop): "claimable" | "claimed" | "refunded" | "expired" {
  if (drop.claimed) return "claimed";
  if (drop.refunded) return "refunded";
  if (drop.expiresAt < Math.floor(Date.now() / 1000)) return "expired";
  return "claimable";
}

export function decodePaymentLog(log: Log): PaymentRecord | null {
  try {
    const decoded = decodeEventLog({
      abi: checkoutAbi,
      eventName: "PaymentReceived",
      data: log.data,
      topics: log.topics,
    });
    if (!decoded.args) return null;
    const args = decoded.args as unknown as {
      orderId: Hex;
      payer: Address;
      merchant: Address;
      amount: bigint;
      fee: bigint;
      fxQuoteHash: Hex;
      paidAt: bigint;
    };
    return {
      orderId: args.orderId,
      payer: args.payer,
      merchant: args.merchant,
      amount: args.amount.toString(),
      fee: args.fee.toString(),
      fxQuoteHash: args.fxQuoteHash,
      paidAt: Number(args.paidAt),
      txHash: log.transactionHash as Hex,
      blockNumber: Number(log.blockNumber),
    };
  } catch {
    return null;
  }
}

export async function findPaymentByTx(txHash: Hex): Promise<PaymentRecord | null> {
  const receipt = await publicClient.getTransactionReceipt({ hash: txHash });
  if (receipt.status !== "success") return null;
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== CHECKOUT_ADDRESS.toLowerCase()) continue;
    const payment = decodePaymentLog(log);
    if (payment) return payment;
  }
  return null;
}

export async function findPaymentByOrderId(orderId: Hex): Promise<PaymentRecord | null> {
  const latest = await publicClient.getBlockNumber({ cacheTime: 0 });
  const deployBlock = BigInt(process.env.NEXT_PUBLIC_DEPLOY_BLOCK || 0);
  const start = latest > 50_000n ? latest - 50_000n : deployBlock;
  const step = 1_000n;
  for (let from = latest; from > start; from -= step) {
    const to = from;
    const fromBlock = from >= step ? from - step + 1n : 0n;
    try {
      const logs = await publicClient.getLogs({
        address: CHECKOUT_ADDRESS,
        event: paymentEvent,
        args: { orderId },
        fromBlock,
        toBlock: to,
      });
      if (logs.length) {
        const payment = decodePaymentLog(logs[logs.length - 1]);
        if (payment) return payment;
      }
    } catch {
      continue;
    }
  }
  return null;
}

export async function getRecentPayments(merchant: Address, limit = 12): Promise<PaymentRecord[]> {
  const latest = await publicClient.getBlockNumber({ cacheTime: 0 });
  const deployBlock = BigInt(process.env.NEXT_PUBLIC_DEPLOY_BLOCK || 0);
  const step = 1_000n;
  const windowStart = latest >= 4999n ? latest - 4999n : 0n;
  const minBlock = deployBlock > windowStart ? deployBlock : windowStart;
  const found: PaymentRecord[] = [];
  for (let to = latest; to >= minBlock; to -= step) {
    const fromBlock = to - minBlock >= step ? to - step + 1n : minBlock;
    const logs = await publicClient.getLogs({
      address: CHECKOUT_ADDRESS,
      event: paymentEvent,
      args: { merchant },
      fromBlock,
      toBlock: to,
    });
    for (const log of logs) {
      const payment = decodePaymentLog(log);
      if (payment) found.push(payment);
    }
    if (found.length >= limit) break;
  }
  return found.sort((a, b) => b.paidAt - a.paidAt).slice(0, limit);
}

export function relayerAccount() {
  const raw = process.env.RELAYER_PRIVATE_KEY;
  if (!raw) throw new Error("Missing RELAYER_PRIVATE_KEY. Run: npm run keys");
  const key = raw.startsWith("0x") ? raw : `0x${raw}`;
  return privateKeyToAccount(key as Hex);
}

export function relayerWallet() {
  return createWalletClient({
    account: relayerAccount(),
    chain: aevum,
    transport: http(AEVUM_RPC, { timeout: 30_000, retryCount: 1 }),
  });
}

export async function getTokenBalance(address: Address): Promise<bigint> {
  return publicClient.readContract({
    address: TUSD8_ADDRESS,
    abi: [
      {
        type: "function",
        name: "balanceOf",
        stateMutability: "view",
        inputs: [{ name: "account", type: "address" }],
        outputs: [{ type: "uint256" }],
      },
    ],
    functionName: "balanceOf",
    args: [address],
  });
}
