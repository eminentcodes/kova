import { NextResponse } from "next/server";
import { CHAIN_ID, REGISTRY_ADDRESS } from "@/lib/chain";
import { fail } from "@/lib/server/api";
import { getMerchantByHandle, handleHash } from "@/lib/server/chain";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ handle: string }> },
) {
  try {
    const { handle: raw } = await params;
    const handle = raw.trim().toLowerCase().replace(/^@/, "");
    if (!/^[a-z0-9_]{3,32}$/.test(handle)) {
      return fail("Enter a valid merchant handle.");
    }
    if (REGISTRY_ADDRESS === "0x0000000000000000000000000000000000000000") {
      return fail("Business profiles are unavailable until checkout is deployed on Aevum.", 503);
    }

    const merchant = await getMerchantByHandle(handle);
    if (!merchant) return fail("No merchant found for that handle.", 404);

    return NextResponse.json(
      {
        merchant,
        handleHash: handleHash(handle),
        registry: REGISTRY_ADDRESS,
        chainId: CHAIN_ID,
        verified: merchant.verified,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      },
    );
  } catch (error) {
    console.error("[merchants]", error);
    return fail("Could not load this business profile. Try again.", 500);
  }
}
