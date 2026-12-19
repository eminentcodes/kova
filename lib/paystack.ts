import { createHmac, timingSafeEqual } from "node:crypto";

const DEFAULT_BASE_URL = "https://api.paystack.co";

export function paystackSecretKey(): string {
  return process.env.PAYSTACK_SECRET_KEY?.trim() || "";
}

export function paystackConfigured(): boolean {
  return paystackMode() !== null;
}

export function paystackMode(): "test" | "live" | null {
  const key = paystackSecretKey();
  if (key.startsWith("sk_test_")) return "test";
  if (key.startsWith("sk_live_")) return "live";
  return null;
}

function paystackBaseUrl(): string {
  return (process.env.PAYSTACK_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

async function paystackRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const key = paystackSecretKey();
  if (!key) throw new Error("Paystack is not configured");
  let response: Response;
  try {
    response = await fetch(`${paystackBaseUrl()}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error("Could not reach Paystack. Check your connection and try again.");
  }
  const payload = (await response.json().catch(() => null)) as
    | { status?: boolean; message?: string; data?: T }
    | null;
  if (!response.ok || !payload?.status || payload.data === undefined) {
    throw new Error(payload?.message || `Paystack request failed with status ${response.status}`);
  }
  return payload.data;
}

export interface InitializeTransactionInput {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, string | number | undefined>;
}

export interface InitializeTransactionResult {
  authorizationUrl: string;
  accessCode: string;
  reference: string;
}

export async function initializeTransaction(
  input: InitializeTransactionInput,
): Promise<InitializeTransactionResult> {
  const data = await paystackRequest<{ authorization_url: string; access_code: string; reference: string }>(
    "/transaction/initialize",
    {
      method: "POST",
      body: JSON.stringify({
        email: input.email,
        amount: String(input.amountKobo),
        reference: input.reference,
        callback_url: input.callbackUrl,
        metadata: input.metadata,
      }),
    },
  );
  return {
    authorizationUrl: data.authorization_url,
    accessCode: data.access_code,
    reference: data.reference,
  };
}

export interface VerifyTransactionResult {
  status: string;
  amount: number;
  reference: string;
  currency?: string;
  metadata?: Record<string, unknown>;
  customer?: { first_name?: string; last_name?: string; email?: string };
}

export async function verifyTransaction(reference: string): Promise<VerifyTransactionResult> {
  return paystackRequest<VerifyTransactionResult>(`/transaction/verify/${encodeURIComponent(reference)}`, {
    method: "GET",
  });
}

export interface PaystackBank {
  code: string;
  name: string;
}

export async function listBanks(): Promise<PaystackBank[]> {
  const data = await paystackRequest<Array<{ name?: string; code?: string }>>("/bank?currency=NGN&type=nuban", {
    method: "GET",
  });
  const seen = new Set<string>();
  const banks: PaystackBank[] = [];
  for (const entry of data) {
    const code = String(entry.code ?? "").trim();
    const name = String(entry.name ?? "").trim();
    if (!code || !name || seen.has(code)) continue;
    seen.add(code);
    banks.push({ code, name });
  }
  return banks.sort((a, b) => a.name.localeCompare(b.name));
}

export async function resolveAccountNumber(
  accountNumber: string,
  bankCode: string,
): Promise<{ accountName: string; accountNumber: string }> {
  const query = new URLSearchParams({ account_number: accountNumber, bank_code: bankCode });
  const data = await paystackRequest<{ account_name: string; account_number: string }>(`/bank/resolve?${query}`, {
    method: "GET",
  });
  return { accountName: data.account_name, accountNumber: data.account_number };
}

export async function createTransferRecipient(input: {
  name: string;
  accountNumber: string;
  bankCode: string;
}): Promise<{ recipientCode: string }> {
  const data = await paystackRequest<{ recipient_code: string }>("/transferrecipient", {
    method: "POST",
    body: JSON.stringify({
      type: "nuban",
      name: input.name,
      account_number: input.accountNumber,
      bank_code: input.bankCode,
      currency: "NGN",
    }),
  });
  return { recipientCode: data.recipient_code };
}

export async function initiateTransfer(input: {
  amountKobo: number;
  recipientCode: string;
  reason: string;
  reference: string;
}): Promise<{ transferCode: string; reference: string; status: string }> {
  const data = await paystackRequest<{ transfer_code: string; reference: string; status: string }>("/transfer", {
    method: "POST",
    body: JSON.stringify({
      source: "balance",
      amount: String(input.amountKobo),
      recipient: input.recipientCode,
      reason: input.reason,
      reference: input.reference,
      currency: "NGN",
    }),
  });
  return {
    transferCode: data.transfer_code,
    reference: data.reference,
    status: data.status,
  };
}

export interface VerifyTransferResult {
  status: string;
  reference: string;
  transferCode: string;
  amountKobo: number;
  reason: string | null;
  failures: string | null;
}

export async function verifyTransfer(reference: string): Promise<VerifyTransferResult> {
  const data = await paystackRequest<{
    status?: string;
    reference?: string;
    transfer_code?: string;
    amount?: number | string;
    reason?: string | null;
    failures?: unknown;
  }>(`/transfer/verify/${encodeURIComponent(reference)}`, { method: "GET" });
  return {
    status: String(data.status ?? "pending"),
    reference: String(data.reference || reference),
    transferCode: String(data.transfer_code ?? ""),
    amountKobo: Number(data.amount ?? 0),
    reason: typeof data.reason === "string" && data.reason.trim() ? data.reason.trim() : null,
    failures:
      typeof data.failures === "string"
        ? data.failures.trim()
        : data.failures
          ? JSON.stringify(data.failures)
          : null,
  };
}

export function computePaystackSignature(rawBody: string, secretKey: string): string {
  return createHmac("sha512", secretKey).update(rawBody, "utf8").digest("hex");
}

export function verifyWebhookSignature(
  rawBody: string,
  signature: string | null | undefined,
  secretOverride?: string,
): boolean {
  const secret = secretOverride ?? paystackSecretKey();
  if (!secret || !signature) return false;
  const expected = computePaystackSignature(rawBody, secret);
  if (signature.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(signature, "utf8"), Buffer.from(expected, "utf8"));
  } catch {
    return false;
  }
}

export interface PaystackWebhookEvent {
  event: string;
  data: {
    reference?: string;
    status?: string;
    amount?: number;
    currency?: string;
    transfer_code?: string;
    reason?: string;
    metadata?: Record<string, unknown> | string | null;
    customer?: { first_name?: string; last_name?: string; email?: string };
  };
}
