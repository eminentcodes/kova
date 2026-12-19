import { NextResponse } from "next/server";
import { listSupportedBanks } from "@/lib/banks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ banks: await listSupportedBanks() });
}
