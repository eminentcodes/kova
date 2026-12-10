import { NextResponse } from "next/server";
import { BaseError, isHex, verifyTypedData, type Hex } from "viem";
import { LINKDROP_ADDRESS, publicClient } from "@/lib/chain";
import { linkDropAbi } from "@/lib/abi";
import { linkDropDomain, refundTypes } from "@/lib/quote";
import { fail, hex32, noStore, uintString } from "@/lib/server/api";
import { getLinkDrop, relayerAccount, relayerWallet } from "@/lib/server/chain";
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

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (rateLimited(`drop-refund-ip:${clientIp(req)}`, 10)) {
    return fail("Too many requests. Wait a minute.", 429);
  }
  if (LINKDROP_ADDRESS === "0x0000000000000000000000000000000000000000") {
    return fail("Contracts are not deployed yet. Run npm run deploy.", 503);
  }

  const { id } = await params;
  if (!hex32(id)) return fail("Invalid claim link ID.");

  let body: { validUntil?: string; signature?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return fail("Invalid JSON.");
  }
  if (!uintString(body.validUntil) || !isHex(body.signature ?? "")) {
    return fail("A refund expiry and sender signature are required.");
  }

  const validUntil = BigInt(body.validUntil);
  const signature = body.signature as Hex;
  const now = BigInt(Math.floor(Date.now() / 1000));
  if (validUntil < now || validUntil > now + 3600n) {
    return fail("The refund signature is outside its validity window. Sign again.");
  }

  if (!dailyBudget(DAILY_TX_LIMIT)) {
    return fail("The relayer reached its daily limit. Try again tomorrow.", 503);
  }
  if (!reserve(`drop-refund:${id}`)) {
    return fail("This link is already being refunded.", 409);
  }

  try {
    const drop = await getLinkDrop(id);
    if (!drop) return fail("No transfer found for this link.", 404);
    if (drop.claimed) return fail("This link was already claimed.", 409);
    if (drop.refunded) return fail("This link was already refunded.", 409);
    if (drop.expiresAt >= Math.floor(Date.now() / 1000)) {
      return fail("The link has not expired yet.", 409);
    }

    if (rateLimited(`drop-refund:${drop.sender.toLowerCase()}`, 3)) {
      return fail("Too many refund attempts for this wallet. Wait a minute.", 429);
    }

    const validSignature = await verifyTypedData({
      address: drop.sender,
      domain: linkDropDomain(LINKDROP_ADDRESS),
      types: refundTypes,
      primaryType: "Refund",
      message: { dropId: id, validUntil },
      signature,
    });
    if (!validSignature) return fail("The sender refund signature is invalid.", 403);

    const { request } = await publicClient.simulateContract({
      address: LINKDROP_ADDRESS,
      abi: linkDropAbi,
      functionName: "refundWithSignature",
      args: [id, validUntil, signature],
      account: relayerAccount(),
    });

    const wallet = relayerWallet();
    const legacyRequest = { ...request, type: "legacy" } as unknown as Parameters<typeof wallet.writeContract>[0];
    const hash = await wallet.writeContract(legacyRequest);
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") {
      return fail("The refund transaction reverted.", 502);
    }

    recordRelay();
    return noStore({
      dropId: id,
      status: "refunded",
      sender: drop.sender,
      amount: drop.amount.toString(),
      txHash: hash,
      blockNumber: Number(receipt.blockNumber),
      explorer: `https://explorer-test.qday.info/tx/${hash}`,
    });
  } catch (error) {
    const message = error instanceof BaseError ? error.shortMessage : "Refund relay failed.";
    console.error("[linkdrops/refund]", error);
    return fail(message, 500);
  } finally {
    release(`drop-refund:${id}`);
  }
}
