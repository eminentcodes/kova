export const MIN_INVOICE_KOBO = 10_000;
export const MAX_INVOICE_KOBO = 1_000_000_000;
export const MIN_WITHDRAWAL_KOBO = 10_000;
export const MAX_DEMO_TOPUP_KOBO = 50_000_000;
export const DEMO_BUYER_CREDIT_KOBO = 10_000_000;
export const DEMO_TOPUP_KOBO = 5_000_000;

export class MoneyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MoneyError";
  }
}

/**
 * Convert a Naira string or number to integer kobo without floating-point arithmetic.
 * Accepts optional Naira sign, commas and up to two decimal places.
 */
export function parseNairaToKobo(input: string | number): number {
  const raw =
    typeof input === "number"
      ? Number.isFinite(input)
        ? input.toFixed(2)
        : ""
      : String(input ?? "").trim();
  const cleaned = raw.replace(/[₦,\s]/g, "").replace(/^NGN/i, "");
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) throw new MoneyError("Enter a valid Naira amount with up to 2 decimal places");
  const naira = Number(match[1]);
  const fraction = (match[2] ?? "").padEnd(2, "0");
  const kobo = naira * 100 + Number(fraction || "0");
  if (!Number.isSafeInteger(kobo)) throw new MoneyError("Amount is too large");
  if (kobo <= 0) throw new MoneyError("Amount must be greater than zero");
  return kobo;
}

/** Format integer kobo as Naira, e.g. 2500000 -> ₦25,000.00 */
export function formatKobo(kobo: number, options: { decimals?: boolean } = {}): string {
  const showDecimals = options.decimals ?? true;
  const safe = Number.isFinite(kobo) ? Math.trunc(kobo) : 0;
  const negative = safe < 0;
  const abs = Math.abs(safe);
  const naira = Math.floor(abs / 100);
  const remainder = abs % 100;
  const grouped = String(naira).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const body = showDecimals ? `${grouped}.${String(remainder).padStart(2, "0")}` : grouped;
  return `${negative ? "-" : ""}₦${body}`;
}

/** Split a formatted amount into whole Naira and decimal parts for receipt typography. */
export function splitKobo(kobo: number): { naira: string; kobo: string; symbol: string } {
  const safe = Math.max(0, Math.trunc(kobo));
  const naira = String(Math.floor(safe / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return { symbol: "₦", naira, kobo: String(safe % 100).padStart(2, "0") };
}

/** Plain decimal Naira string for form inputs, e.g. 2500000 -> "25000.00" */
export function koboToNairaInput(kobo: number): string {
  const safe = Math.max(0, Math.trunc(kobo));
  return `${Math.floor(safe / 100)}.${String(safe % 100).padStart(2, "0")}`;
}

export function assertKoboRange(kobo: number, min: number, max: number, label: string): void {
  if (!Number.isSafeInteger(kobo) || kobo < min || kobo > max) {
    throw new MoneyError(`${label} must be between ${formatKobo(min)} and ${formatKobo(max)}`);
  }
}
