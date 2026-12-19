import { NextResponse } from "next/server";
import { nowIso } from "@/lib/format";
import { paystackConfigured, paystackMode } from "@/lib/paystack";
import { getPqcPublicInfo } from "@/lib/pqc";
import { twilioConfigured } from "@/lib/twilio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const pqc = getPqcPublicInfo();
    return NextResponse.json({
      ok: true,
      service: "kova",
      version: "2.0.0",
      database: "sqlite",
      pqc: { algorithm: pqc.algorithm, keyId: pqc.keyId, spec: pqc.spec },
      paystack: { configured: paystackConfigured(), mode: paystackMode() },
      whatsapp: { configured: twilioConfigured() },
      time: nowIso(),
    });
  } catch (error) {
    console.error("[kova] health check failed", error);
    return NextResponse.json({ ok: false, service: "kova" }, { status: 503 });
  }
}
