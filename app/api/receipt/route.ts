import { NextResponse } from "next/server";
import { CHAIN_ID, CHECKOUT_ADDRESS, isConfigured } from "@/lib/chain";
import { base64UrlDecode, usdExact } from "@/lib/format";
import { hashFxQuote } from "@/lib/quote";
import { hexId } from "@/lib/workspace";
import { findPaymentByOrderId, findPaymentByTx, getMerchantByPayout } from "@/lib/server/chain";
import { sealReceipt } from "@/lib/server/pqc";
import type { FxQuote, Receipt } from "@/lib/types";

export const runtime = "nodejs";

function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

export async function GET(req: Request) {
  if (!isConfigured) return fail("Checkout is not deployed.", 503);
  try {
    const url = new URL(req.url);
    const tx = url.searchParams.get("tx");
    const orderId = url.searchParams.get("orderId");
    if (!tx && !orderId) return fail("Provide a transaction hash or order id.");
    const reference = tx || orderId;
    if (!hexId(reference)) return fail("Enter a 32-byte transaction hash or order id.");

    const payment = tx
      ? await findPaymentByTx(reference)
      : await findPaymentByOrderId(reference);
    if (!payment) return fail("No Kova payment found for that transaction.", 404);

    const merchant = await getMerchantByPayout(payment.merchant);
    const amount = BigInt(payment.amount);
    const fee = BigInt(payment.fee);
    const net = amount - fee;

    let fx: FxQuote | null = null;
    let fxMatched = false;
    const encodedFx = url.searchParams.get("fx");
    if (encodedFx) {
      try {
        const candidate = JSON.parse(base64UrlDecode(encodedFx)) as FxQuote;
        if (hashFxQuote(candidate).toLowerCase() === payment.fxQuoteHash.toLowerCase()) {
          fx = candidate;
          fxMatched = true;
        }
      } catch {
        fx = null;
      }
    }

    const receipt: Receipt = {
      version: "kova-receipt/1",
      chainId: CHAIN_ID,
      checkout: CHECKOUT_ADDRESS,
      txHash: payment.txHash,
      blockNumber: payment.blockNumber,
      orderId: payment.orderId,
      merchant: {
        handle: merchant?.handle || "unknown",
        name: merchant?.name || "Unknown merchant",
        payout: payment.merchant,
      },
      payer: payment.payer,
      amount: usdExact(amount),
      fee: usdExact(fee),
      net: usdExact(net),
      currency: "tUSD8",
      fx,
      paidAt: new Date(payment.paidAt * 1000).toISOString(),
    };

    const sealed = sealReceipt(receipt);
    return NextResponse.json({
      sealed,
      onchain: {
        txHash: payment.txHash,
        blockNumber: payment.blockNumber,
        explorer: `https://explorer-test.qday.info/tx/${payment.txHash}`,
        fxMatched,
      },
    });
  } catch (error) {
    console.error("[receipt]", error);
    return fail(error instanceof Error ? error.message : "Could not build the receipt.", 500);
  }
}
