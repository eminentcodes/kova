import { NextResponse } from "next/server";
import { isAddress, type Address } from "viem";
import { CHAIN_ID, LINKDROP_ADDRESS } from "@/lib/chain";
import { claimTypes, linkDropDomain } from "@/lib/quote";
import { fail, hex32, noStore } from "@/lib/server/api";
import { getLinkDrop, linkDropStatus } from "@/lib/server/chain";
import { clientIp, rateLimited } from "@/lib/server/limits";

export const runtime = "nodejs";

const DEFAULT_TTL = 10 * 60;
const MAX_TTL = 60 * 60;

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (rateLimited(`claim-intent-ip:${clientIp(req)}`, 30)) {
    return fail("Too many requests. Wait a minute.", 429);
  }
  if (LINKDROP_ADDRESS === "0x0000000000000000000000000000000000000000") {
    return fail("Contracts are not deployed yet. Run npm run deploy.", 503);
  }

  const { id } = await params;
  if (!hex32(id)) return fail("Invalid claim link ID.");

  let body: { recipient?: string; ttlSeconds?: number };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return fail("Invalid JSON.");
  }
  if (!isAddress(body.recipient ?? "")) return fail("A valid recipient address is required.");

  try {
    const drop = await getLinkDrop(id);
    if (!drop) return fail("No transfer found for this link.", 404);
    const status = linkDropStatus(drop);
    if (status !== "claimable") {
      return fail(
        status === "expired" ? "This link expired." : `This link is already ${status}.`,
        status === "expired" ? 410 : 409,
      );
    }

    const now = Math.floor(Date.now() / 1000);
    const ttl = Math.floor(Number(body.ttlSeconds ?? DEFAULT_TTL));
    if (!Number.isFinite(ttl) || ttl < 60 || ttl > MAX_TTL) {
      return fail("Claim signature expiry must be between 1 minute and 1 hour.");
    }
    const validUntil = BigInt(Math.min(now + ttl, drop.expiresAt));
    if (validUntil <= BigInt(now)) return fail("This link expired.", 410);

    const recipient = body.recipient as Address;
    return noStore({
      dropId: id,
      secretHash: drop.secretHash,
      recipient,
      validUntil: validUntil.toString(),
      expiresAt: drop.expiresAt,
      amount: drop.amount.toString(),
      chainId: CHAIN_ID,
      linkDrop: LINKDROP_ADDRESS,
      typedData: {
        domain: linkDropDomain(LINKDROP_ADDRESS),
        types: claimTypes,
        primaryType: "Claim",
        message: {
          dropId: id,
          secretHash: drop.secretHash,
          recipient,
          validUntil: validUntil.toString(),
        },
      },
      next: "Sign typedData with the recipient wallet, then POST the signature to /claim.",
    });
  } catch (error) {
    console.error("[linkdrops/claim-intent]", error);
    return fail("Could not prepare the claim.", 500);
  }
}
