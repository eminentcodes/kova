import { NextResponse } from "next/server";
import {
  BaseError,
  isAddress,
  isHex,
  verifyTypedData,
  type Address,
  type Hex,
} from "viem";
import { LINKDROP_ADDRESS, publicClient } from "@/lib/chain";
import { linkDropAbi } from "@/lib/abi";
import {
  linkDropCreateNonce,
  splitSignature,
  receiveWithAuthorizationTypes,
  tusd8Domain,
} from "@/lib/quote";
import { fail, hex32, noStore, positiveAmount, uintString } from "@/lib/server/api";
import { getLinkDrop, getTokenBalance, relayerAccount, relayerWallet } from "@/lib/server/chain";
import {
  clientIp,
  dailyBudget,
  rateLimited,
  recordRelay,
  release,
  reserve,
} from "@/lib/server/limits";

export const runtime = "nodejs";
export const maxDuration = 60;

const DAILY_TX_LIMIT = Number(process.env.RELAYER_DAILY_TX_LIMIT || 500);
const MAX_TTL = 30 * 24 * 60 * 60;
const MAX_DROP_UNITS = BigInt(process.env.MAX_LINK_DROP_USD || 10_000) * 1_000_000n;

export async function POST(req: Request) {
  if (rateLimited(`drop-create-ip:${clientIp(req)}`, 12)) {
    return fail("Too many requests. Wait a minute.", 429);
  }
  if (LINKDROP_ADDRESS === "0x0000000000000000000000000000000000000000") {
    return fail("Contracts are not deployed yet. Run npm run deploy.", 503);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return fail("Invalid JSON.");
  }

  if (
    !hex32(body.dropId) ||
    !isAddress(body.sender as string) ||
    !positiveAmount(body.amount) ||
    !uintString(body.expiresAt) ||
    !hex32(body.secretHash) ||
    !uintString(body.validAfter) ||
    !uintString(body.validBefore) ||
    !isHex(body.signature as string)
  ) {
    return fail("Invalid transfer details.");
  }

  const dropId = body.dropId;
  const sender = body.sender as Address;
  const amount = BigInt(body.amount);
  const expiresAt = BigInt(body.expiresAt);
  const secretHash = body.secretHash;
  const validAfter = BigInt(body.validAfter);
  const validBefore = BigInt(body.validBefore);
  const signature = body.signature as Hex;
  const now = BigInt(Math.floor(Date.now() / 1000));

  if (rateLimited(`drop-create:${sender.toLowerCase()}`, 4)) {
    return fail("Too many transfers from this wallet. Wait a minute.", 429);
  }
  if (!dailyBudget(DAILY_TX_LIMIT)) {
    return fail("The relayer reached its daily limit. Try again tomorrow.", 503);
  }
  if (amount > MAX_DROP_UNITS) return fail(`The transfer limit is ${MAX_DROP_UNITS / 1_000_000n} tUSD8.`);
  if (expiresAt <= now + 60n || expiresAt > now + BigInt(MAX_TTL)) {
    return fail("The claim link expiry is outside the allowed window.");
  }
  if (validBefore <= now || validBefore > now + 3600n || validAfter > validBefore) {
    return fail("The authorization window is invalid. Sign again.");
  }
  if (BigInt(secretHash) === 0n) return fail("The claim secret is invalid.");
  if (!reserve(`drop-create:${dropId}`)) {
    return fail("This transfer is already being submitted.", 409);
  }

  try {
    if (await getLinkDrop(dropId)) {
      return fail("This transfer already exists.", 409);
    }

    const balance = await getTokenBalance(sender);
    if (balance < amount) {
      return fail("This wallet does not have enough tUSD8.", 402);
    }

    const nonce = linkDropCreateNonce(dropId);
    const validSignature = await verifyTypedData({
      address: sender,
      domain: tusd8Domain(),
      types: receiveWithAuthorizationTypes,
      primaryType: "ReceiveWithAuthorization",
      message: {
        from: sender,
        to: LINKDROP_ADDRESS,
        value: amount,
        validAfter,
        validBefore,
        nonce,
      },
      signature,
    });
    if (!validSignature) {
      return fail("The sender authorization signature is invalid.");
    }

    const { v, r, s } = splitSignature(signature);
    const { request } = await publicClient.simulateContract({
      address: LINKDROP_ADDRESS,
      abi: linkDropAbi,
      functionName: "createWithAuthorization",
      args: [
        dropId,
        sender,
        amount,
        expiresAt,
        secretHash,
        validAfter,
        validBefore,
        v,
        r,
        s,
      ],
      account: relayerAccount(),
    });

    const wallet = relayerWallet();
    const legacyRequest = { ...request, type: "legacy" } as unknown as Parameters<typeof wallet.writeContract>[0];
    const hash = await wallet.writeContract(legacyRequest);
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") {
      return fail("The transfer transaction reverted.", 502);
    }

    recordRelay();
    return noStore({
      dropId,
      status: "created",
      txHash: hash,
      blockNumber: Number(receipt.blockNumber),
      explorer: `https://explorer-test.qday.info/tx/${hash}`,
    });
  } catch (error) {
    const message = error instanceof BaseError ? error.shortMessage : "The transfer could not be relayed.";
    console.error("[linkdrops/create]", error);
    return fail(message, 500);
  } finally {
    release(`drop-create:${dropId}`);
  }
}
