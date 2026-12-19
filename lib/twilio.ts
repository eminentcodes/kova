import { createHmac, timingSafeEqual } from "node:crypto";

export function twilioConfigured(): boolean {
  return Boolean(process.env.TWILIO_ACCOUNT_SID?.trim() && process.env.TWILIO_AUTH_TOKEN?.trim());
}

function twilioApiBaseUrl(): string {
  return (process.env.TWILIO_API_BASE_URL?.trim() || "https://api.twilio.com").replace(/\/+$/, "");
}

export function twilioWhatsAppFrom(): string {
  const raw = process.env.TWILIO_WHATSAPP_FROM?.trim() || "whatsapp:+14155238886";
  return raw.startsWith("whatsapp:") ? raw : `whatsapp:${raw}`;
}

export function toWhatsAppAddress(phone: string): string {
  return phone.startsWith("whatsapp:") ? phone : `whatsapp:${phone}`;
}

export interface SendWhatsAppResult {
  ok: boolean;
  simulated: boolean;
  error?: string;
}

export async function sendWhatsAppMessage(to: string, body: string): Promise<SendWhatsAppResult> {
  if (!twilioConfigured()) {
    if (process.env.KOVA_QUIET !== "1") {
      console.info(`[kova:whatsapp] simulated -> ${to}: ${body.replace(/\n+/g, " | ")}`);
    }
    return { ok: true, simulated: true };
  }
  const sid = process.env.TWILIO_ACCOUNT_SID!.trim();
  const token = process.env.TWILIO_AUTH_TOKEN!.trim();
  const params = new URLSearchParams({
    From: twilioWhatsAppFrom(),
    To: toWhatsAppAddress(to),
    Body: body,
  });
  try {
    const response = await fetch(`${twilioApiBaseUrl()}/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 300);
      console.error(
        `[kova:whatsapp] Twilio send failed with status ${response.status}${detail ? `: ${detail}` : ""}`,
      );
      return { ok: false, simulated: false, error: `Twilio returned HTTP ${response.status}` };
    }
    return { ok: true, simulated: false };
  } catch (error) {
    console.error("[kova:whatsapp] Twilio send failed", error);
    return { ok: false, simulated: false, error: "Could not reach Twilio" };
  }
}

export function twilioWebhookUrl(req: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  const requestUrl = new URL(req.url);
  let base = configured;
  if (!base) {
    const proto =
      req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
      requestUrl.protocol.replace(/:$/, "") ||
      "https";
    const host =
      req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
      req.headers.get("host")?.trim() ||
      requestUrl.host;
    base = `${proto}://${host}`;
  }
  return `${base}/api/webhooks/whatsapp${requestUrl.search}`;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function computeTwilioSignature(url: string, params: Record<string, string>, authToken: string): string {
  const data = Object.keys(params)
    .sort()
    .reduce((acc, key) => `${acc}${key}${params[key]}`, url);
  return createHmac("sha1", authToken).update(data, "utf8").digest("base64");
}

export function validateTwilioSignature(
  url: string,
  params: Record<string, string>,
  signature: string | null | undefined,
): boolean {
  if (!twilioConfigured()) return true;
  const token = process.env.TWILIO_AUTH_TOKEN!.trim();
  if (!signature) return false;
  const expected = computeTwilioSignature(url, params, token);
  const givenBuffer = Buffer.from(signature, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");
  if (givenBuffer.length !== expectedBuffer.length) return false;
  return timingSafeEqual(givenBuffer, expectedBuffer);
}
