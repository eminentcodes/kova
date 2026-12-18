import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { errorResponse } from "@/lib/errors";
import { twilioConfigured } from "@/lib/twilio";
import { whatsappBotNumber, whatsappDeepLink } from "@/lib/urls";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireApiUser();
    return NextResponse.json({
      role: user.role,
      whatsappLinked: user.whatsappLinked,
      whatsappNumber: user.whatsappNumber,
      whatsappLinkCode: user.whatsappLinkCode,
      whatsappDeepLink: user.whatsappLinkCode ? whatsappDeepLink(user.whatsappLinkCode) : null,
      botNumber: whatsappBotNumber(),
      configured: twilioConfigured(),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
