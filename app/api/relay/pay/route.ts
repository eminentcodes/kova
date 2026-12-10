import { NextResponse } from "next/server";
import {
  BaseError,
  InsufficientFundsError,
  isAddress,
  isHex,
  verifyTypedData,
  type Address,
  type Hex,
} from "viem";
import {
  CHECKOUT_ADDRESS,
  REGISTRY_ADDRESS,
  isConfigured,
  publicClient,
} from "@/lib/chain";
import { checkoutAbi, registryAbi } from "@/lib/abi";
import { checkoutDomain, orderQuoteTypes } from "@/lib/quote";
import {
  getTokenBalance,
  isOrderPaid,
  relayerWallet,
} from "@/lib/server/chain";
import { billSponsor, sponsorUnavailable } from "@/lib/server/sponsorship";
import {
  clientIp,
  rateLimited,
  recordRelay,
  release,
  reserve,
} from "@/lib/server/limits";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const PER_IP_PER_MINUTE = 10;
const PER_PAYER_PER_MINUTE = 3;

function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

function hex32(value: unknown): value is Hex {
  return typeof value === "string" && isHex(value) && value.length === 66;
}

function uintString(value: unknown): value is string {
  return typeof value === "string" && /^\d{1,78}$/.test(value);
}

export async function GET() {
  const available = Boolean(await billSponsor());
  return NextResponse.json(available ? {available} : {available,error:sponsorUnavailable}, {status:available ? 200 : 503, headers:{"Cache-Control":"no-store"}});
}

export async function POST(req: Request) {
  if (!isConfigured) return fail("Checkout is not deployed.", 503);
  if (rateLimited(`pay-ip:${clientIp(req)}`, PER_IP_PER_MINUTE)) {
    return fail("Too many requests. Wait a minute.", 429);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return fail("Invalid JSON.");
  }

  const quote = body.quote as Record<string, unknown> | undefined;
  const quoteSignature = body.quoteSignature;
  const payer = body.payer;
  if (
    !quote ||
    !hex32(quote.orderId) ||
    !isAddress(quote.merchant as string) ||
    !uintString(quote.amount) ||
    !uintString(quote.expiresAt) ||
    !hex32(quote.fxQuoteHash) ||
    !isHex(quoteSignature as string) ||
    !isAddress(payer as string) ||
    !uintString(body.validAfter) ||
    !uintString(body.validBefore) ||
    typeof body.v !== "number" ||
    !hex32(body.r) ||
    !hex32(body.s)
  ) {
    return fail("Malformed payment request.");
  }

  const payerAddress = payer as Address;
  if (rateLimited(`payer:${payerAddress.toLowerCase()}`, PER_PAYER_PER_MINUTE)) {
    return fail("Too many payments from this address. Wait a minute.", 429);
  }
  const amount = BigInt(quote.amount);
  const expiresAt = BigInt(quote.expiresAt);
  const validAfter = BigInt(body.validAfter);
  const validBefore = BigInt(body.validBefore);
  const now = BigInt(Math.floor(Date.now() / 1000));
  if (expiresAt < now) return fail("This quote expired. Ask the merchant for a new bill.");
  if (validBefore <= now) return fail("The payment authorization expired. Sign again.");
  if (validBefore > now + 3600n) return fail("The authorization window is too long.");

  const v = body.v < 27 ? body.v + 27 : body.v;
  if (v !== 27 && v !== 28) return fail("Invalid signature parity.");
  if (!reserve(`pay:${quote.orderId}`)) return fail("This order is already being submitted.", 409);

  try {
    if (await isOrderPaid(quote.orderId)) {
      return fail("This order is already paid. Start a new bill.", 409);
    }

    const verified = await publicClient.readContract({
      address: REGISTRY_ADDRESS,
      abi: registryAbi,
      functionName: "isVerified",
      args: [quote.merchant as Address],
    });
    if (!verified) return fail("This merchant is not verified.", 403);

    const onchainSigner = await publicClient.readContract({
      address: CHECKOUT_ADDRESS,
      abi: checkoutAbi,
      functionName: "quoteSigner",
    });
    const validQuote = await verifyTypedData({
      address: onchainSigner as Address,
      domain: checkoutDomain(CHECKOUT_ADDRESS),
      types: orderQuoteTypes,
      primaryType: "OrderQuote",
      message: {
        orderId: quote.orderId,
        merchant: quote.merchant as Address,
        amount,
        expiresAt: BigInt(quote.expiresAt),
        fxQuoteHash: quote.fxQuoteHash as Hex,
      },
      signature: quoteSignature as Hex,
    });
    if (!validQuote) return fail("The order quote signature is invalid.");

    const balance = await getTokenBalance(payerAddress);
    if (balance < amount) {
      return fail("This wallet does not have enough tUSD8 for the bill.", 402);
    }

    const sponsor = await billSponsor();
    if (!sponsor) return fail(sponsorUnavailable,503);
    const payment = {
      address: CHECKOUT_ADDRESS,
      abi: checkoutAbi,
      functionName: "payWithAuthorization",
      args: [
        {
          orderId: quote.orderId,
          merchant: quote.merchant as Address,
          amount,
          expiresAt: BigInt(quote.expiresAt),
          fxQuoteHash: quote.fxQuoteHash as Hex,
        },
        quoteSignature as Hex,
        payerAddress,
        validAfter,
        validBefore,
        v,
        body.r as Hex,
        body.s as Hex,
      ],
      account: sponsor.account,
    } as const;
    const estimate = await publicClient.estimateContractGas(payment);
    const gas = estimate + estimate / 5n;
    if (sponsor.balance < gas * sponsor.gasPrice) return fail(sponsorUnavailable,503);

    const wallet = relayerWallet();
    const hash = await wallet.writeContract({...payment,gas,gasPrice:sponsor.gasPrice,type:"legacy"});
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    recordRelay();
    if (receipt.status !== "success") {
      return fail("The payment transaction reverted.", 502);
    }
    return NextResponse.json({ hash, blockNumber: Number(receipt.blockNumber) });
  } catch (error) {
    if (error instanceof BaseError && error.walk(cause=>cause instanceof InsufficientFundsError)) return fail(sponsorUnavailable,503);
    const message = error instanceof BaseError ? error.shortMessage : "Payment relay failed.";
    console.error("[relay/pay]", message);
    return fail(message, 500);
  } finally {
    release(`pay:${quote.orderId}`);
  }
}
