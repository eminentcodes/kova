import { createHash } from "node:crypto";

export interface SandboxVirtualAccount {
  bankName: string;
  accountNumber: string;
  accountName: string;
  reference: string;
}

export function sandboxVirtualAccount(invoiceId: string): SandboxVirtualAccount {
  const digest = createHash("sha256").update(`kova-sandbox:${invoiceId}`).digest();
  const six = ((digest.readUIntBE(0, 3) % 900000) + 100000).toString();
  return {
    bankName: "Kova Sandbox Bank",
    accountNumber: `9021${six}`,
    accountName: `KOVA SANDBOX / ${invoiceId}`,
    reference: `SBX-${invoiceId}`,
  };
}
