import { AppError } from "./errors";
import { listBanks, paystackConfigured, resolveAccountNumber } from "./paystack";
import type { Bank } from "./types";

export const NIGERIAN_BANKS: Bank[] = [
  { code: "044", name: "Access Bank" },
  { code: "050", name: "Ecobank Nigeria" },
  { code: "51318", name: "FairMoney Microfinance Bank" },
  { code: "214", name: "FCMB" },
  { code: "070", name: "Fidelity Bank" },
  { code: "011", name: "First Bank of Nigeria" },
  { code: "058", name: "GTBank" },
  { code: "082", name: "Keystone Bank" },
  { code: "50211", name: "Kuda Microfinance Bank" },
  { code: "50515", name: "Moniepoint Microfinance Bank" },
  { code: "999992", name: "OPay" },
  { code: "999991", name: "PalmPay" },
  { code: "076", name: "Polaris Bank" },
  { code: "101", name: "Providus Bank" },
  { code: "221", name: "Stanbic IBTC Bank" },
  { code: "232", name: "Sterling Bank" },
  { code: "033", name: "United Bank for Africa" },
  { code: "032", name: "Union Bank of Nigeria" },
  { code: "215", name: "Unity Bank" },
  { code: "035", name: "Wema Bank" },
  { code: "057", name: "Zenith Bank" },
];

const FIRST_NAMES = ["ADEOLA", "CHINEDU", "FATIMA", "EMEKA", "AISHA", "TUNDE", "NGOZI", "IBRAHIM", "KEMI", "UCHENNA"];
const LAST_NAMES = ["OKAFOR", "ADEYEMI", "BELLO", "EZE", "IBRAHIM", "BALOGUN", "NWOSU", "MUSA", "ADEBOLA", "OKON"];

export interface ResolvedAccount {
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  sandbox: boolean;
}

export function findBank(code: string): Bank | undefined {
  return NIGERIAN_BANKS.find((bank) => bank.code === code.trim());
}

let liveBankCache: { banks: Bank[]; fetchedAt: number } | null = null;
const BANK_CACHE_MS = 6 * 60 * 60 * 1000;

export function clearBankCache(): void {
  liveBankCache = null;
}

export async function listSupportedBanks(): Promise<Bank[]> {
  if (!paystackConfigured()) return NIGERIAN_BANKS;
  if (liveBankCache && Date.now() - liveBankCache.fetchedAt < BANK_CACHE_MS) {
    return liveBankCache.banks;
  }
  try {
    const live = await listBanks();
    if (live.length > 0) {
      liveBankCache = { banks: live, fetchedAt: Date.now() };
      return live;
    }
  } catch (error) {
    console.warn("[kova:paystack] bank list fetch failed", error instanceof Error ? error.message : error);
  }
  return NIGERIAN_BANKS;
}

export function normalizeAccountNumber(input: string): string {
  return String(input ?? "").replace(/[\s-]/g, "");
}

export function sandboxAccountName(accountNumber: string): string {
  const digits = accountNumber.replace(/\D/g, "0").padEnd(10, "0");
  const first = FIRST_NAMES[Number(digits.slice(6, 8)) % FIRST_NAMES.length];
  const last = LAST_NAMES[Number(digits.slice(8, 10)) % LAST_NAMES.length];
  return `${first} ${last}`;
}

export async function resolveBankAccount(bankCodeInput: string, accountNumberInput: string): Promise<ResolvedAccount> {
  const bankCode = String(bankCodeInput ?? "").trim();
  const accountNumber = normalizeAccountNumber(accountNumberInput);
  const supported = await listSupportedBanks();
  const bank = supported.find((entry) => entry.code === bankCode);
  if (!bank) throw new AppError("Select a supported Nigerian bank", 400, "invalid_bank");
  if (!/^\d{10}$/.test(accountNumber)) {
    throw new AppError("Enter a 10-digit NUBAN account number", 400, "invalid_account_number");
  }
  if (paystackConfigured()) {
    try {
      const resolved = await resolveAccountNumber(accountNumber, bankCode);
      return {
        bankCode,
        bankName: bank.name,
        accountNumber: resolved.accountNumber,
        accountName: resolved.accountName,
        sandbox: false,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not resolve account";
      throw new AppError(`Account resolution failed: ${message}`, 400, "resolution_failed");
    }
  }
  return {
    bankCode,
    bankName: bank.name,
    accountNumber,
    accountName: sandboxAccountName(accountNumber),
    sandbox: true,
  };
}
