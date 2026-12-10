import { NextResponse } from "next/server";
import { isAddress, isHex, verifyTypedData, type Address, type Hex } from "viem";
import { LINKDROP_ADDRESS, publicClient } from "@/lib/chain";
import { linkDropAbi } from "@/lib/abi";
import { claimTypes, linkDropDomain, linkDropSecretHash } from "@/lib/quote";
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
  if (rateLimited(`drop-claim-ip:${clientIp(req)}`, 20)) {
    return fail("Too many requests. Wait a minute.", 429);
  }
  if (LINKDROP_ADDRESS === "0x0000000000000000000000000000000000000000") {
    return fail("Contracts are not deployed yet. Run npm run deploy.", 503);
  }

  const { id } = await params;
  if (!hex32(id)) return fail("Invalid claim link ID.");

  let body: { recipient?: string; secret?: string; validUntil?: string; signature?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return fail("Invalid JSON.");
  }
  if (
    !isAddress(body.recipient ?? "") ||
    !hex32(body.secret) ||
    !uintString(body.validUntil) ||
    !isHex(body.signature ?? "")
  ) {
    return fail("A recipient address, claim secret, expiry, and recipient signature are required.");
  }

  const recipient = body.recipient as Address;
  const secret = body.secret;
  const validUntil = BigInt(body.validUntil);
  const signature = body.signature as Hex;
  const now = BigInt(Math.floor(Date.now() / 1000));
  if (rateLimited(`drop-claim:${recipient.toLowerCase()}`, 5)) {
    return fail("Too many claims for this wallet. Wait a minute.", 429);
  }
  if (!dailyBudget(DAILY_TX_LIMIT)) {
    return fail("The relayer reached its daily limit. Try again tomorrow.", 503);
  }
  if (!reserve(`drop-claim:${id}`)) {
    return fail("This link is already being claimed.", 409);
  }

  try {
    const drop = await getLinkDrop(id);
    if (!drop) return fail("No transfer found for this link.", 404);
    if (drop.claimed) return fail("This link was already claimed.", 409);
    if (drop.refunded) return fail("This link was refunded to the sender.", 409);
    if (drop.expiresAt < Math.floor(Date.now() / 1000)) {
      return fail("This link expired. Ask the sender for a new one.", 410);
    }

    const expected = linkDropSecretHash(secret);
    if (expected.toLowerCase() !== drop.secretHash.toLowerCase()) {
      return fail("This claim link is not valid.", 403);
    }

    if (validUntil < now || validUntil > BigInt(drop.expiresAt) || validUntil > now + 3600n) {
      return fail("The claim signature is outside its validity window. Sign again.");
    }

    const validSignature = await verifyTypedData({
      address: recipient,
      domain: linkDropDomain(LINKDROP_ADDRESS),
      types: claimTypes,
      primaryType: "Claim",
      message: {
        dropId: id,
        secretHash: drop.secretHash,
        recipient,
        validUntil,
      },
      signature,
    });
    if (!validSignature) return fail("The recipient claim signature is invalid.", 403);

    const { request } = await publicClient.simulateContract({
      address: LINKDROP_ADDRESS,
      abi: linkDropAbi,
      functionName: "claimWithSignature",
      args: [id, secret, recipient, validUntil, signature],
      account: relayerAccount(),
    });

    const wallet = relayerWallet();
    const legacyRequest = { ...request, type: "legacy" } as unknown as Parameters<typeof wallet.writeContract>[0];
    const hash = await wallet.writeContract(legacyRequest);
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") {
      return fail("The claim transaction reverted.", 502);
    }

    recordRelay();
    return noStore({
      dropId: id,
      status: "claimed",
      recipient,
      txHash: hash,
      blockNumber: Number(receipt.blockNumber),
      explorer: `https://explorer-test.qday.info/tx/${hash}`,
    });
  } catch {
    return fail("The claim could not be confirmed. Check the link status before retrying.", 500);
  } finally {
    release(`drop-claim:${id}`);
  }
}
