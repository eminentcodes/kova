import { NextResponse } from "next/server";
import { handleWhatsAppMessage } from "@/lib/services/whatsapp";
import { escapeXml, validateTwilioSignature } from "@/lib/twilio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function xmlResponse(message: string, status = 200): NextResponse {
  const body = `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(message)}</Message></Response>`;
  return new NextResponse(body, {
    status,
    headers: { "Content-Type": "text/xml; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function POST(req: Request) {
  let params: Record<string, string> = {};
  try {
    const form = await req.formData();
    for (const [key, value] of form.entries()) {
      params[key] = typeof value === "string" ? value : "";
    }
  } catch {
    return xmlResponse("Could not read the message. Send Hi to try again.", 400);
  }

  const configuredBase = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  const signatureUrl = configuredBase ? `${configuredBase}/api/webhooks/whatsapp` : req.url;
  const signature = req.headers.get("x-twilio-signature");
  if (!validateTwilioSignature(signatureUrl, params, signature)) {
    return xmlResponse("Invalid webhook signature.", 403);
  }

  try {
    const result = await handleWhatsAppMessage({
      from: params.From ?? "",
      body: params.Body ?? "",
      profileName: params.ProfileName,
    });
    return xmlResponse(result.reply);
  } catch (error) {
    console.error("[kova:whatsapp] webhook failed", error);
    return xmlResponse("Kova could not process that message. Please try again.", 500);
  }
}
