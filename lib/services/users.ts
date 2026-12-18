import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { AppError } from "../errors";
import { collapseSpaces, nowIso } from "../format";
import { newLinkCode, newSixDigitPin, newUserId } from "../ids";
import { DEMO_BUYER_CREDIT_KOBO, DEMO_TOPUP_KOBO, MAX_DEMO_TOPUP_KOBO } from "../money";
import { normalizeNigerianPhone, PhoneError } from "../phone";
import { demoAccountFor } from "../demo";
import { queryOne, withTransaction } from "../db";
import type { PublicUser, Role, UserRow } from "../types";
import { whatsappDeepLink } from "../urls";

export interface CreateUserInput {
  fullName: string;
  businessName?: string | null;
  phoneNumber: string;
  pin: string;
  role: string;
}

export interface InsertUserInput {
  id?: string;
  fullName: string;
  businessName: string | null;
  phoneNumber: string;
  role: Role;
  pinHash: string;
  linkCode: string | null;
  whatsappLinked: boolean;
  whatsappNumber: string | null;
  balanceKobo: number;
}

export interface WhatsAppOnboardResult {
  user: PublicUser;
  created: boolean;
  pin?: string;
}

function asPhoneError(error: unknown): never {
  if (error instanceof PhoneError) throw new AppError(error.message, 400, "invalid_phone");
  throw error;
}

export function normalizePhoneOrThrow(input: string): string {
  try {
    return normalizeNigerianPhone(input);
  } catch (error) {
    asPhoneError(error);
  }
}

export function validatePhoneNumber(input: string): string {
  return normalizePhoneOrThrow(input);
}

export function validatePin(pinInput: string): string {
  const pin = String(pinInput ?? "").trim();
  if (!/^\d{4,6}$/.test(pin)) {
    throw new AppError("PIN must be 4 to 6 digits", 400, "invalid_pin");
  }
  return pin;
}

export function hashPin(pin: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(pin, salt, 32).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  try {
    const expected = Buffer.from(parts[2], "hex");
    const actual = scryptSync(pin, parts[1], expected.length);
    if (actual.length !== expected.length) return false;
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    fullName: row.full_name,
    businessName: row.business_name,
    phoneNumber: row.phone_number,
    role: row.role,
    walletBalanceKobo: row.wallet_balance_kobo,
    bankCode: row.bank_code,
    bankName: row.bank_name,
    accountNumber: row.account_number,
    accountName: row.account_name,
    whatsappLinked: row.whatsapp_linked === 1,
    whatsappNumber: row.whatsapp_number,
    whatsappLinkCode: row.whatsapp_link_code,
    createdAt: row.created_at,
  };
}

export function displayName(user: Pick<UserRow, "full_name" | "business_name">): string {
  return user.business_name || user.full_name;
}

export function findUserById(id: string): UserRow | undefined {
  return queryOne<UserRow>("SELECT * FROM users WHERE id = ?", id);
}

export function findUserByPhone(phoneInput: string): UserRow | undefined {
  const phone = validatePhoneNumber(phoneInput);
  return queryOne<UserRow>("SELECT * FROM users WHERE phone_number = ?", phone);
}

export function findUserByWhatsAppNumber(phoneInput: string): UserRow | undefined {
  const phone = validatePhoneNumber(phoneInput);
  return queryOne<UserRow>("SELECT * FROM users WHERE whatsapp_number = ?", phone);
}

export function findUserByLinkCode(codeInput: string): UserRow | undefined {
  const code = String(codeInput ?? "").trim().toUpperCase();
  return queryOne<UserRow>("SELECT * FROM users WHERE whatsapp_link_code = ?", code);
}

function uniqueUserId(): string {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const id = newUserId();
    if (!queryOne("SELECT 1 AS found FROM users WHERE id = ?", id)) return id;
  }
  throw new AppError("Could not allocate an account ID. Try again.", 500, "id_allocation_failed");
}

function uniqueLinkCode(): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const code = newLinkCode();
    if (!queryOne("SELECT 1 AS found FROM users WHERE whatsapp_link_code = ?", code)) return code;
  }
  throw new AppError("Could not allocate a WhatsApp linking code. Try again.", 500, "id_allocation_failed");
}

function assertCleanName(value: string, label: string, min = 2, max = 80): string {
  const clean = collapseSpaces(String(value ?? ""));
  if (clean.length < min || clean.length > max) {
    throw new AppError(`${label} must be ${min} to ${max} characters`, 400, "invalid_name");
  }
  return clean;
}

function insertUser(input: InsertUserInput): UserRow {
  const phone = validatePhoneNumber(input.phoneNumber);
  const fullName = assertCleanName(input.fullName, "Full name");
  let businessName: string | null = null;
  if (input.role === "MERCHANT") {
    businessName = assertCleanName(input.businessName ?? "", "Business name");
  }
  let whatsappNumber: string | null = null;
  if (input.whatsappNumber) whatsappNumber = validatePhoneNumber(input.whatsappNumber);
  if (!Number.isSafeInteger(input.balanceKobo) || input.balanceKobo < 0) {
    throw new AppError("Invalid opening balance", 400, "invalid_balance");
  }
  return withTransaction((db) => {
    const existing = db
      .prepare("SELECT id FROM users WHERE phone_number = ? OR (? IS NOT NULL AND whatsapp_number = ?)")
      .get(phone, whatsappNumber, whatsappNumber) as unknown as { id: string } | undefined;
    if (existing) {
      throw new AppError("An account with this phone number already exists", 409, "account_exists");
    }
    const id = input.id ?? uniqueUserId();
    const createdAt = nowIso();
    try {
      db.prepare(
        `INSERT INTO users (
          id, full_name, business_name, phone_number, role, wallet_balance_kobo, pin_hash,
          whatsapp_linked, whatsapp_number, whatsapp_link_code, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        fullName,
        businessName,
        phone,
        input.role,
        input.balanceKobo,
        input.pinHash,
        input.whatsappLinked ? 1 : 0,
        whatsappNumber,
        input.linkCode,
        createdAt,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (/UNIQUE/i.test(message)) {
        throw new AppError("An account with this phone number already exists", 409, "account_exists");
      }
      throw error;
    }
    return db.prepare("SELECT * FROM users WHERE id = ?").get(id) as unknown as UserRow;
  });
}

export function createUser(input: CreateUserInput): { user: PublicUser; whatsappDeepLink: string } {
  const role = input.role === "MERCHANT" || input.role === "BUYER" ? input.role : null;
  if (!role) throw new AppError("Choose an account type", 400, "invalid_role");
  const fullName = assertCleanName(input.fullName, "Full name");
  const pin = validatePin(input.pin);
  const phone = validatePhoneNumber(input.phoneNumber);
  const businessName = role === "MERCHANT" ? assertCleanName(input.businessName ?? "", "Business name") : null;
  const linkCode = uniqueLinkCode();
  const row = insertUser({
    fullName,
    businessName,
    phoneNumber: phone,
    role,
    pinHash: hashPin(pin),
    linkCode,
    whatsappLinked: false,
    whatsappNumber: null,
    balanceKobo: role === "BUYER" ? DEMO_BUYER_CREDIT_KOBO : 0,
  });
  return { user: toPublicUser(row), whatsappDeepLink: whatsappDeepLink(linkCode) };
}

export function authenticateUser(phoneInput: string, pinInput: string): PublicUser {
  const phone = validatePhoneNumber(phoneInput);
  const pin = String(pinInput ?? "").trim();
  if (!pin) throw new AppError("Enter your PIN", 400, "invalid_pin");
  const row = queryOne<UserRow>("SELECT * FROM users WHERE phone_number = ?", phone);
  if (!row || !row.pin_hash || !verifyPin(pin, row.pin_hash)) {
    throw new AppError("Phone number or PIN is incorrect", 401, "invalid_credentials");
  }
  return toPublicUser(row);
}

export function linkWhatsAppByCode(codeInput: string, senderInput: string): PublicUser {
  const code = String(codeInput ?? "").trim().toUpperCase();
  if (!/^LINK-[A-Z0-9]{4}$/.test(code)) {
    throw new AppError("That linking code is not valid", 400, "invalid_link_code");
  }
  const sender = normalizePhoneOrThrow(senderInput);
  return withTransaction((db) => {
    const user = db.prepare("SELECT * FROM users WHERE whatsapp_link_code = ?").get(code) as unknown as UserRow | undefined;
    if (!user) {
      throw new AppError("That linking code is invalid or has already been used.", 404, "invalid_link_code");
    }
    const conflict = db
      .prepare("SELECT id FROM users WHERE whatsapp_number = ? AND id <> ?")
      .get(sender, user.id) as unknown as { id: string } | undefined;
    if (conflict) {
      throw new AppError("This WhatsApp number is already linked to another Kova account.", 409, "whatsapp_conflict");
    }
    db.prepare(
      "UPDATE users SET whatsapp_linked = 1, whatsapp_number = ?, whatsapp_link_code = NULL WHERE id = ?",
    ).run(sender, user.id);
    const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id) as unknown as UserRow;
    return toPublicUser(updated);
  });
}

export function linkWhatsAppByPhone(senderInput: string): PublicUser | null {
  const sender = normalizePhoneOrThrow(senderInput);
  return withTransaction((db) => {
    const user = db.prepare("SELECT * FROM users WHERE phone_number = ?").get(sender) as unknown as UserRow | undefined;
    if (!user) return null;
    const conflict = db
      .prepare("SELECT id FROM users WHERE whatsapp_number = ? AND id <> ?")
      .get(sender, user.id) as unknown as { id: string } | undefined;
    if (conflict) {
      throw new AppError("This WhatsApp number is already linked to another Kova account.", 409, "whatsapp_conflict");
    }
    db.prepare(
      "UPDATE users SET whatsapp_linked = 1, whatsapp_number = ?, whatsapp_link_code = NULL WHERE id = ?",
    ).run(sender, user.id);
    const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id) as unknown as UserRow;
    return toPublicUser(updated);
  });
}

export function onboardWhatsAppMerchant(senderInput: string, profileName?: string): WhatsAppOnboardResult {
  const sender = normalizePhoneOrThrow(senderInput);
  const existing = findUserByWhatsAppNumber(sender) ?? findUserByPhone(sender);
  if (existing) {
    let linked = existing;
    if (existing.whatsapp_linked !== 1 || existing.whatsapp_number !== sender) {
      const updated = linkWhatsAppByPhone(sender);
      if (updated) linked = findUserById(updated.id) ?? existing;
    }
    return { user: toPublicUser(linked), created: false };
  }
  const pin = newSixDigitPin();
  const cleanProfile = collapseSpaces(String(profileName ?? "")).slice(0, 80);
  const row = insertUser({
    fullName: cleanProfile.length >= 2 ? cleanProfile : "Kova Merchant",
    businessName: "My Business",
    phoneNumber: sender,
    role: "MERCHANT",
    pinHash: hashPin(pin),
    linkCode: null,
    whatsappLinked: true,
    whatsappNumber: sender,
    balanceKobo: 0,
  });
  return { user: toPublicUser(row), created: true, pin };
}

export function updateBusinessName(userId: string, businessNameInput: string): PublicUser {
  const businessName = assertCleanName(businessNameInput, "Business name");
  return withTransaction((db) => {
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as unknown as UserRow | undefined;
    if (!user) throw new AppError("Account not found", 404, "user_not_found");
    if (user.role !== "MERCHANT") {
      throw new AppError("Only merchant accounts have a business name", 403, "merchant_only");
    }
    db.prepare("UPDATE users SET business_name = ? WHERE id = ?").run(businessName, userId);
    const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as unknown as UserRow;
    return toPublicUser(updated);
  });
}

export function topUpDemoWallet(userId: string, amountKobo: number = DEMO_TOPUP_KOBO): PublicUser {
  if (!Number.isSafeInteger(amountKobo) || amountKobo <= 0 || amountKobo > MAX_DEMO_TOPUP_KOBO) {
    throw new AppError("Demo top-up must be between ₦1 and ₦500,000", 400, "invalid_topup");
  }
  return withTransaction((db) => {
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as unknown as UserRow | undefined;
    if (!user) throw new AppError("Account not found", 404, "user_not_found");
    if (user.role !== "BUYER") {
      throw new AppError("Demo wallet top-ups are available on buyer accounts", 403, "buyer_only");
    }
    db.prepare("UPDATE users SET wallet_balance_kobo = wallet_balance_kobo + ? WHERE id = ?").run(amountKobo, userId);
    const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as unknown as UserRow;
    return toPublicUser(updated);
  });
}

/**
 * Ensure the deterministic judge accounts exist in the current database.
 * Existing accounts are returned untouched so demo balances are never reset.
 */
export function ensureDemoAccount(role: Role): PublicUser {
  const account = demoAccountFor(role);
  const existing = findUserByPhone(account.phoneNumber);
  if (existing) return toPublicUser(existing);
  const row = insertUser({
    fullName: account.fullName,
    businessName: account.businessName,
    phoneNumber: account.phoneNumber,
    role: account.role,
    pinHash: hashPin(account.pin),
    linkCode: uniqueLinkCode(),
    whatsappLinked: false,
    whatsappNumber: null,
    balanceKobo: account.openingBalanceKobo,
  });
  return toPublicUser(row);
}

