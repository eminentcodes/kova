import { NextResponse } from "next/server";
import { getPqcPublicInfo } from "@/lib/server/pqc";

export const runtime = "nodejs";

export async function GET() {
  try {
    return NextResponse.json(getPqcPublicInfo(), {
      headers: {
        "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "PQC public key is not configured.",
      },
      { status: 503 },
    );
  }
}
