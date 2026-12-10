import { fail } from "@/lib/server/api";

export function POST() {
  return fail("New personal transfers are no longer available. Existing links can still be claimed or refunded on their original deployment.",410);
}
