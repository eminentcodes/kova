import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { formatUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  CHECKOUT_ADDRESS,
  CHAIN_ID,
  publicClient,
} from "@/lib/chain";
import { checkoutAbi } from "@/lib/abi";
import { validBill } from "@/lib/workspace";
import { checkoutDomain, hashFxQuote, orderQuoteTypes } from "@/lib/quote";
import { getMerchantByHandle } from "@/lib/server/chain";
import { quoteUnits, usdNgnRate } from "@/lib/server/fx";
import { billSponsor, sponsorUnavailable } from "@/lib/server/sponsorship";
import type { FxQuote } from "@/lib/types";

export const runtime = "nodejs";

function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

export async function POST(req: Request) {
  try {
    if (CHECKOUT_ADDRESS === "0x0000000000000000000000000000000000000000") {
      return fail("Contracts are not deployed yet. Run npm run deploy.", 503);
    }

    const body = (await req.json()) as { handle?: string; amountNgn?: number | string };
    const handle = body.handle?.trim().toLowerCase().replace(/^@/, "");
    const amountNgn = Number(body.amountNgn);
    if (!handle || !/^[a-z0-9_]{3,32}$/.test(handle)) {
      return fail("Enter a valid merchant handle.");
    }
    if (!validBill(String(body.amountNgn))) {
      return fail("Enter a bill between 1 and 10,000,000 NGN.");
    }

    const merchant = await getMerchantByHandle(handle);
    if (!merchant) return fail("No merchant found for that handle.", 404);
    if (!merchant.verified) {
      return fail("This merchant is not verified yet. Kova only accepts verified merchants for POS payments.", 403);
    }

    const quoteSignerKey = process.env.QUOTE_SIGNER_PRIVATE_KEY;
    if (!quoteSignerKey) {
      return fail("Quote signer is not configured. Run npm run keys.", 503);
    }

    const [onchainSigner, feeBps] = await Promise.all([publicClient.readContract({
      address: CHECKOUT_ADDRESS,
      abi: [{ type: "function", name: "quoteSigner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] }],
      functionName: "quoteSigner",
    }),publicClient.readContract({address:CHECKOUT_ADDRESS,abi:checkoutAbi,functionName:"feeBps"})]);
    const signer = privateKeyToAccount(
      (quoteSignerKey.startsWith("0x") ? quoteSignerKey : `0x${quoteSignerKey}`) as `0x${string}`,
    );
    if (onchainSigner.toLowerCase() !== signer.address.toLowerCase()) {
      return fail("The deployed checkout uses a different quote signer. Redeploy or update QUOTE_SIGNER_PRIVATE_KEY.", 503);
    }

    if (!await billSponsor()) return fail(sponsorUnavailable,503);
    const reference = await usdNgnRate().catch(()=>null);
    if (!reference) return fail("A current USD/NGN reference rate is unavailable. No checkout was issued.",503);
    const amountUnits = quoteUnits(String(body.amountNgn),reference.rate);
    if (amountUnits <= 0n) return fail("The bill is below the smallest transferable amount.");
    const now = Math.floor(Date.now() / 1000);
    const expiresAt = now + 300;
    const fx: FxQuote = {
      quoteId: `q_${randomBytes(8).toString("hex")}`,
      ngn: amountNgn.toFixed(2),
      rate: reference.rate,
      usd: formatUnits(amountUnits,6),
      quotedAt: new Date(now * 1000).toISOString(),
      expiresAt: new Date(expiresAt * 1000).toISOString(),
      source: "ExchangeRate-API",
      observedAt: reference.observedAt,
    };

    const orderId = `0x${randomBytes(32).toString("hex")}` as `0x${string}`;
    const fxQuoteHash = hashFxQuote(fx);
    const quote = {
      orderId,
      merchant: merchant.payout,
      amount: amountUnits.toString(),
      expiresAt: String(expiresAt),
      fxQuoteHash,
    };

    const quoteSignature = await signer.signTypedData({
      domain: checkoutDomain(CHECKOUT_ADDRESS),
      types: orderQuoteTypes,
      primaryType: "OrderQuote",
      message: {
        orderId,
        merchant: merchant.payout,
        amount: amountUnits,
        expiresAt: BigInt(expiresAt),
        fxQuoteHash,
      },
    });

    return NextResponse.json({
      quote,
      quoteSignature,
      fx,
      merchant,
      chainId: CHAIN_ID,
      checkout: CHECKOUT_ADDRESS,
      quoteSigner: signer.address,
      feeBps: Number(feeBps),
    });
  } catch (error) {
    console.error("[quote]", error);
    return fail(error instanceof Error ? error.message : "Could not create a quote.", 500);
  }
}
