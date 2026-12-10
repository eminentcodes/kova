import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { isAddress, toHex, type Address } from "viem";
import { CHAIN_ID, LINKDROP_ADDRESS } from "@/lib/chain";
import { linkDropCreateNonce, linkDropSecretHash, receiveWithAuthorizationTypes, tusd8Domain } from "@/lib/quote";
import { fail, noStore, positiveAmount } from "@/lib/server/api";
import { getTokenBalance } from "@/lib/server/chain";
import { clientIp, rateLimited } from "@/lib/server/limits";

export const runtime = "nodejs";

const DEFAULT_TTL = 24 * 60 * 60;
const MIN_TTL = 15 * 60;
const MAX_TTL = 30 * 24 * 60 * 60;
const AUTH_WINDOW = 30 * 60;
const MAX_DROP_UNITS = BigInt(process.env.MAX_LINK_DROP_USD || 10_000) * 1_000_000n;

export async function POST(req: Request) {
  if (rateLimited(`drop-prepare-ip:${clientIp(req)}`, 20)) {
    return fail("Too many requests. Wait a minute.", 429);
  }
  if (LINKDROP_ADDRESS === "0x0000000000000000000000000000000000000000") {
    return fail("Contracts are not deployed yet. Run npm run deploy.", 503);
  }

  let body: { sender?: string; amount?: string; ttlSeconds?: number };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return fail("Invalid JSON.");
  }

  if (!isAddress(body.sender ?? "")) return fail("A valid sender address is required.");
  if (!positiveAmount(body.amount)) return fail("Amount must be a positive tUSD8 unit string.");

  const sender = body.sender as Address;
  if (rateLimited(`drop-prepare:${sender.toLowerCase()}`, 10)) {
    return fail("Too many transfers from this wallet. Wait a minute.", 429);
  }

  const amount = BigInt(body.amount);
  if (amount > MAX_DROP_UNITS) return fail(`The transfer limit is ${MAX_DROP_UNITS / 1_000_000n} tUSD8.`);

  const ttl = Math.floor(Number(body.ttlSeconds ?? DEFAULT_TTL));
  if (!Number.isFinite(ttl) || ttl < MIN_TTL || ttl > MAX_TTL) {
    return fail("Expiry must be between 15 minutes and 30 days.");
  }

  try {
    const balance = await getTokenBalance(sender);
    if (balance < amount) return fail("This wallet does not have enough tUSD8.", 402);

    const now = Math.floor(Date.now() / 1000);
    const dropId = toHex(randomBytes(32));
    const secret = toHex(randomBytes(32));
    const secretHash = linkDropSecretHash(secret);
    const expiresAt = now + ttl;
    const validAfter = "0";
    const validBefore = String(now + AUTH_WINDOW);
    const nonce = linkDropCreateNonce(dropId);

    return noStore({
      dropId,
      secret,
      secretHash,
      sender,
      amount: amount.toString(),
      expiresAt,
      validAfter,
      validBefore,
      nonce,
      chainId: CHAIN_ID,
      linkDrop: LINKDROP_ADDRESS,
      claimPath: `/claim/${dropId}#${secret}`,
      typedData: {
        domain: tusd8Domain(),
        types: receiveWithAuthorizationTypes,
        primaryType: "ReceiveWithAuthorization",
        message: {
          from: sender,
          to: LINKDROP_ADDRESS,
          value: amount.toString(),
          validAfter,
          validBefore,
          nonce,
        },
      },
      next: "Sign typedData with the sender wallet, then POST the signature to /api/linkdrops.",
    });
  } catch (error) {
    console.error("[linkdrops/prepare]", error);
    return fail(error instanceof Error ? error.message : "Could not prepare the transfer.", 500);
  }
}
