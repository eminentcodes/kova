import { NextResponse } from "next/server";
import { CHAIN_ID, LINKDROP_ADDRESS } from "@/lib/chain";
import { fail, hex32 } from "@/lib/server/api";
import { getLinkDrop, linkDropStatus } from "@/lib/server/chain";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    if (!hex32(id)) return fail("Invalid claim link ID.");
    if (LINKDROP_ADDRESS === "0x0000000000000000000000000000000000000000") {
      return fail("Contracts are not deployed yet. Run npm run deploy.", 503);
    }

    const drop = await getLinkDrop(id);
    if (!drop) return fail("No transfer found for this link.", 404);

    return NextResponse.json(
      {
        drop: {
          dropId: drop.dropId,
          sender: drop.sender,
          amount: drop.amount.toString(),
          expiresAt: drop.expiresAt,
          expiresAtIso: new Date(drop.expiresAt * 1000).toISOString(),
          secretHash: drop.secretHash,
          claimed: drop.claimed,
          refunded: drop.refunded,
        },
        status: linkDropStatus(drop),
        linkDrop: LINKDROP_ADDRESS,
        chainId: CHAIN_ID,
        explorer: `https://explorer-test.qday.info/address/${LINKDROP_ADDRESS}`,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[linkdrops/get]", error);
    return fail("Could not read the transfer.", 500);
  }
}
