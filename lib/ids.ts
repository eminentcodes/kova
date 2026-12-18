import { randomBytes, randomInt } from "node:crypto";

export function newInvoiceId(): string {
  return `INV-${randomInt(1000, 10000)}`;
}

export function newReceiptId(): string {
  return `RCP-${randomInt(1000, 10000)}`;
}

export function newPayoutId(): string {
  return `WDR-${randomInt(1000, 10000)}`;
}

export function newUserId(): string {
  return `USR-${randomBytes(4).toString("hex").toUpperCase()}`;
}

export function newLinkCode(): string {
  return `LINK-${randomInt(1000, 10000)}`;
}

export function newSixDigitPin(): string {
  return String(randomInt(100000, 1000000));
}

export function randomToken(bytes = 6): string {
  return randomBytes(bytes).toString("hex");
}
