export function getAppUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`.replace(/\/+$/, "");
  return "http://localhost:3000";
}

export function payUrl(invoiceId: string): string {
  return `${getAppUrl()}/pay/${encodeURIComponent(invoiceId)}`;
}

export function verifyUrl(receiptId: string): string {
  return `${getAppUrl()}/verify/${encodeURIComponent(receiptId)}`;
}

export function receiptUrl(receiptId: string): string {
  return `${getAppUrl()}/receipt/${encodeURIComponent(receiptId)}`;
}

export function whatsappBotNumber(): string {
  const configured = process.env.WHATSAPP_BOT_NUMBER?.trim();
  if (configured) return configured.replace(/[^\d]/g, "");
  const from = process.env.TWILIO_WHATSAPP_FROM?.trim();
  if (from) return from.replace(/[^\d]/g, "");
  return "14155238886";
}

export function whatsappDeepLink(code: string): string {
  return `https://wa.me/${whatsappBotNumber()}?text=${encodeURIComponent(code)}`;
}

export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
