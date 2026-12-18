export class PhoneError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PhoneError";
  }
}

/** Normalize a Nigerian mobile number to E.164 (+234XXXXXXXXXX). */
export function normalizeNigerianPhone(input: string): string {
  const raw = String(input ?? "").trim();
  const compact = raw.replace(/[\s\-()]/g, "");
  let national = compact.replace(/^\+/, "");
  if (national.startsWith("234")) national = national.slice(3);
  else if (national.startsWith("0")) national = national.slice(1);
  if (!/^[789][01]\d{8}$/.test(national)) {
    throw new PhoneError("Enter a valid Nigerian mobile number, for example 08012345678");
  }
  return `+234${national}`;
}

export function tryNormalizePhone(input: string): string | null {
  try {
    return normalizeNigerianPhone(input);
  } catch {
    return null;
  }
}

/** Strip the Twilio "whatsapp:" prefix and normalize the sender number. */
export function normalizeWhatsAppAddress(from: string): string {
  return normalizeNigerianPhone(String(from ?? "").replace(/^whatsapp:/i, ""));
}

export function formatNigerianPhone(e164: string | null | undefined): string {
  if (!e164) return "";
  const match = /^\+234(\d{10})$/.exec(e164);
  if (!match) return e164;
  const local = `0${match[1]}`;
  return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
}
