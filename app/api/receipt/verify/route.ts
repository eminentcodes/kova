import { NextResponse } from "next/server";
import { hashReceipt, verifySealedReceipt } from "@/lib/pqc";
import { getPqcKeyId, getPqcPublicKey } from "@/lib/server/pqc";
import type { SealedReceipt } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(req: Request) {
  let body: { sealed?: SealedReceipt };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const sealed = body.sealed;
  if (
    !sealed ||
    typeof sealed !== "object" ||
    !sealed.receipt ||
    typeof sealed.signature !== "string" ||
    typeof sealed.publicKey !== "string" ||
    typeof sealed.receiptHash !== "string"
  ) {
    return NextResponse.json(
      { error: "A sealed receipt object is required." },
      { status: 400 },
    );
  }

  try {
    const expectedPublicKey = getPqcPublicKey();
    const expectedKeyId = getPqcKeyId();
    if (sealed.algorithm !== "ML-DSA-65") {
      return NextResponse.json({
        valid: false,
        reason: "Unsupported signature algorithm.",
      });
    }
    if (sealed.keyId !== expectedKeyId || sealed.publicKey !== expectedPublicKey) {
      return NextResponse.json({
        valid: false,
        reason: "Receipt was not signed by Kova's published PQC key.",
      });
    }

    const recomputed = hashReceipt(sealed.receipt);
    const valid =
      recomputed.hash.toLowerCase() === sealed.receiptHash.toLowerCase() &&
      verifySealedReceipt(sealed, expectedPublicKey);

    return NextResponse.json({
      valid,
      reason: valid ? null : "Receipt contents, hash, or signature do not match.",
      receiptHash: recomputed.hash,
      algorithm: sealed.algorithm,
      keyId: sealed.keyId,
    });
  } catch (error) {
    return NextResponse.json(
      {
        valid: false,
        reason:
          error instanceof Error ? error.message : "Could not verify the receipt.",
      },
      { status: 503 },
    );
  }
}
