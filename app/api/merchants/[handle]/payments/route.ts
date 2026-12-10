import { isConfigured } from "@/lib/chain";
import { fail, noStore } from "@/lib/server/api";
import { getMerchantByHandle, getRecentPayments } from "@/lib/server/chain";

export async function GET(_request: Request, { params }: { params: Promise<{handle:string}> }) {
  const {handle} = await params;
  if (!/^[a-z0-9_]{3,32}$/.test(handle)) return fail("Invalid merchant handle.");
  if (!isConfigured) return fail("Payment history is unavailable until checkout is deployed on Aevum.",503);
  try {
    const merchant = await getMerchantByHandle(handle);
    if (!merchant) return fail("No merchant found for that handle.",404);
    return noStore({merchant, payments:await getRecentPayments(merchant.payout,20)});
  } catch { return fail("Could not read recent checkout events. Try again.",503); }
}
