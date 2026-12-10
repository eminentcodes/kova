import { isConfigured } from "@/lib/chain";
import { fail, hex32, noStore } from "@/lib/server/api";
import { isOrderPaid } from "@/lib/server/chain";

export async function GET(_request: Request, { params }: { params: Promise<{id:string}> }) {
  const { id } = await params;
  if (!hex32(id)) return fail("Invalid order id.");
  if (!isConfigured) return fail("Checkout is not deployed.",503);
  try { return noStore({paid:await isOrderPaid(id)}); } catch { return fail("Payment status is unavailable.",503); }
}
