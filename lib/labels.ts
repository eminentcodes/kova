import type { PaymentRail, PayoutStatus } from "./types";

export function paymentRailLabel(rail: PaymentRail | null | undefined): string {
  if (rail === "KOVA_WALLET") return "Kova Wallet";
  if (rail === "BANK_TRANSFER") return "Bank transfer";
  return "Unpaid";
}

export function payoutStatusLabel(status: PayoutStatus): string {
  if (status === "SUCCESS") return "Paid";
  if (status === "FAILED") return "Failed";
  return "Processing";
}
