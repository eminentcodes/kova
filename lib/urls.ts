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
  return (process.env.WHATSAPP_BOT_NUMBER || "14155238886").replace(/[^\d]/g, "");
}

export function whatsappDeepLink(code: string): string {
  return `https://wa.me/${whatsappBotNumber()}?text=${encodeURIComponent(code)}`;
}

export function whatsappShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
