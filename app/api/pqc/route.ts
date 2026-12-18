import { NextResponse } from "next/server";
import { getPqcPublicInfo } from "@/lib/pqc";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getPqcPublicInfo(), {
    headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" },
  });
}
