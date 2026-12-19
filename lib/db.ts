import fs from "node:fs";
import path from "node:path";
import type { DatabaseSync as DatabaseSyncType } from "node:sqlite";

declare global {
  // eslint-disable-next-line no-var
  var __kovaDb: DatabaseSyncType | undefined;
  // eslint-disable-next-line no-var
  var __kovaTxDepth: number | undefined;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  business_name TEXT,
  phone_number TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('MERCHANT', 'BUYER')),
  wallet_balance_kobo INTEGER NOT NULL DEFAULT 0 CHECK (wallet_balance_kobo >= 0),
  pin_hash TEXT NOT NULL DEFAULT '',
  bank_code TEXT,
  bank_name TEXT,
  account_number TEXT,
  account_name TEXT,
  whatsapp_linked INTEGER NOT NULL DEFAULT 0 CHECK (whatsapp_linked IN (0, 1)),
  whatsapp_number TEXT UNIQUE,
  whatsapp_link_code TEXT UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL REFERENCES users(id),
  item_description TEXT NOT NULL,
  amount_kobo INTEGER NOT NULL CHECK (amount_kobo > 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SETTLED')),
  payment_rail TEXT CHECK (payment_rail IN ('KOVA_WALLET', 'BANK_TRANSFER')),
  gateway_ref TEXT,
  payer_id TEXT REFERENCES users(id),
  payer_name TEXT,
  payer_phone TEXT,
  created_at TEXT NOT NULL,
  settled_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_invoices_merchant ON invoices(merchant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invoices_payer ON invoices(payer_id, settled_at DESC);
CREATE INDEX IF NOT EXISTS idx_invoices_gateway_ref ON invoices(gateway_ref);

CREATE TABLE IF NOT EXISTS receipts (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL UNIQUE REFERENCES invoices(id),
  canonical_payload TEXT NOT NULL,
  mldsa_signature TEXT NOT NULL,
  key_id TEXT NOT NULL,
  algorithm TEXT NOT NULL DEFAULT 'ML-DSA-65',
  issued_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS payouts (
  id TEXT PRIMARY KEY,
  merchant_id TEXT NOT NULL REFERENCES users(id),
  amount_kobo INTEGER NOT NULL CHECK (amount_kobo > 0),
  bank_code TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  account_name TEXT NOT NULL,
  transfer_ref TEXT,
  transfer_code TEXT,
  status TEXT NOT NULL DEFAULT 'PROCESSING' CHECK (status IN ('PROCESSING', 'SUCCESS', 'FAILED')),
  failure_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_payouts_merchant ON payouts(merchant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payouts_transfer_ref ON payouts(transfer_ref);
`;

export type SqlParam = null | number | string;

type SqliteConstructor = new (path: string, options?: { timeout?: number }) => DatabaseSyncType;

function loadSqliteConstructor(): SqliteConstructor {
  const loader = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
  const module = loader
    ? (loader.call(process, "node:sqlite") as { DatabaseSync?: SqliteConstructor } | undefined)
    : undefined;
  if (!module?.DatabaseSync) {
    throw new Error("Kova requires Node.js 22.5 or newer for the built-in node:sqlite module");
  }
  return module.DatabaseSync;
}

function ensureColumn(db: DatabaseSyncType, table: string, column: string, definition: string): void {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as unknown as Array<{ name?: string }>;
  if (columns.some((entry) => entry.name === column)) return;
  try {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/duplicate column/i.test(message)) throw error;
  }
}

export function resolveDbPath(): string {
  const configured = process.env.KOVA_DB_PATH?.trim();
  if (configured) {
    if (configured === ":memory:") return configured;
    return path.resolve(configured);
  }
  if (process.env.VERCEL) return "/tmp/kova.sqlite";
  return path.join(process.cwd(), ".data", "kova.sqlite");
}

export function getDb(): DatabaseSyncType {
  if (globalThis.__kovaDb) return globalThis.__kovaDb;
  const dbPath = resolveDbPath();
  if (dbPath !== ":memory:") fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const DatabaseSync = loadSqliteConstructor();
  const db = new DatabaseSync(dbPath, { timeout: 5000 });
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  db.exec(SCHEMA);
  ensureColumn(db, "invoices", "payer_phone", "TEXT");
  globalThis.__kovaDb = db;
  globalThis.__kovaTxDepth = 0;
  return db;
}

export function closeDb(): void {
  if (globalThis.__kovaDb) {
    try {
      globalThis.__kovaDb.close();
    } catch {
      // Ignore close errors during shutdown.
    }
  }
  globalThis.__kovaDb = undefined;
  globalThis.__kovaTxDepth = 0;
}

export function withTransaction<T>(fn: (db: DatabaseSyncType) => T): T {
  const db = getDb();
  const depth = globalThis.__kovaTxDepth ?? 0;
  if (depth > 0) return fn(db);
  db.exec("BEGIN IMMEDIATE");
  globalThis.__kovaTxDepth = depth + 1;
  try {
    const result = fn(db);
    db.exec("COMMIT");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // Transaction may already be rolled back by SQLite.
    }
    throw error;
  } finally {
    globalThis.__kovaTxDepth = depth;
  }
}

export function queryOne<T>(sql: string, ...params: SqlParam[]): T | undefined {
  const row = getDb().prepare(sql).get(...params);
  return row as unknown as T | undefined;
}

export function queryAll<T>(sql: string, ...params: SqlParam[]): T[] {
  const rows = getDb().prepare(sql).all(...params);
  return rows as unknown as T[];
}

export function execute(sql: string, ...params: SqlParam[]): { changes: number; lastInsertRowid: number } {
  const result = getDb().prepare(sql).run(...params);
  return { changes: Number(result.changes), lastInsertRowid: Number(result.lastInsertRowid) };
}

export function getMeta(key: string): string | null {
  const row = queryOne<{ value: string }>("SELECT value FROM meta WHERE key = ?", key);
  return row ? row.value : null;
}

export function setMeta(key: string, value: string): void {
  execute(
    "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    key,
    value,
  );
}
