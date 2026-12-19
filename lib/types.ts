export type Role = "MERCHANT" | "BUYER";
export type InvoiceStatus = "PENDING" | "SETTLED";
export type PaymentRail = "KOVA_WALLET" | "BANK_TRANSFER";
export type PayoutStatus = "PROCESSING" | "SUCCESS" | "FAILED";

export interface UserRow {
  id: string;
  full_name: string;
  business_name: string | null;
  phone_number: string;
  role: Role;
  wallet_balance_kobo: number;
  pin_hash: string;
  bank_code: string | null;
  bank_name: string | null;
  account_number: string | null;
  account_name: string | null;
  whatsapp_linked: number;
  whatsapp_number: string | null;
  whatsapp_link_code: string | null;
  created_at: string;
}

export interface PublicUser {
  id: string;
  fullName: string;
  businessName: string | null;
  phoneNumber: string;
  role: Role;
  walletBalanceKobo: number;
  bankCode: string | null;
  bankName: string | null;
  accountNumber: string | null;
  accountName: string | null;
  whatsappLinked: boolean;
  whatsappNumber: string | null;
  whatsappLinkCode: string | null;
  createdAt: string;
}

export interface InvoiceRow {
  id: string;
  merchant_id: string;
  item_description: string;
  amount_kobo: number;
  status: InvoiceStatus;
  payment_rail: PaymentRail | null;
  gateway_ref: string | null;
  payer_id: string | null;
  payer_name: string | null;
  payer_phone: string | null;
  created_at: string;
  settled_at: string | null;
}

export interface InvoiceView {
  id: string;
  merchantId: string;
  merchantName: string;
  itemDescription: string;
  amountKobo: number;
  status: InvoiceStatus;
  paymentRail: PaymentRail | null;
  gatewayRef: string | null;
  payerId: string | null;
  payerName: string | null;
  receiptId: string | null;
  createdAt: string;
  settledAt: string | null;
}

export interface ReceiptRow {
  id: string;
  invoice_id: string;
  canonical_payload: string;
  mldsa_signature: string;
  key_id: string;
  algorithm: string;
  issued_at: string;
}

export interface ReceiptPayload {
  amountKobo: number;
  invoiceId: string;
  merchant: string;
  receiptId: string;
  status: "SETTLED";
  timestamp: string;
}

export interface ReceiptView {
  id: string;
  invoiceId: string;
  merchantId: string;
  merchantName: string;
  itemDescription: string;
  amountKobo: number;
  paymentRail: PaymentRail | null;
  payerName: string | null;
  status: InvoiceStatus;
  timestamp: string;
  algorithm: string;
  keyId: string;
  canonicalPayload: string;
  signature: string;
  signatureTruncated: string;
}

export interface ReceiptVerification {
  found: boolean;
  valid: boolean;
  tampered: boolean;
  testMode?: boolean;
  receiptId: string;
  invoiceId?: string;
  merchant?: string;
  itemDescription?: string;
  amountKobo?: number;
  paymentRail?: PaymentRail | null;
  payerName?: string | null;
  timestamp?: string;
  algorithm?: string;
  keyId?: string;
  signatureTruncated?: string;
  reason?: string;
}

export interface PayoutRow {
  id: string;
  merchant_id: string;
  amount_kobo: number;
  bank_code: string;
  bank_name: string;
  account_number: string;
  account_name: string;
  transfer_ref: string | null;
  transfer_code: string | null;
  status: PayoutStatus;
  failure_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface PayoutView {
  id: string;
  amountKobo: number;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  transferRef: string | null;
  transferCode: string | null;
  status: PayoutStatus;
  failureReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Bank {
  code: string;
  name: string;
}

export interface ReceiptNotificationResult {
  deliveries: Array<{ to: string; simulated: boolean; ok: boolean; error?: string }>;
}
