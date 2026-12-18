import path from "node:path";
import { fileURLToPath } from "node:url";
import jitiFactory from "jiti";

process.env.KOVA_QUIET = "1";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const jiti = jitiFactory(path.join(root, "scripts", "seed-demo.mjs"));

const users = jiti(path.join(root, "lib/services/users.ts"));
const invoices = jiti(path.join(root, "lib/services/invoices.ts"));
const settlement = jiti(path.join(root, "lib/services/settlement.ts"));
const money = jiti(path.join(root, "lib/money.ts"));
const db = jiti(path.join(root, "lib/db.ts"));

const merchant = users.ensureDemoAccount("MERCHANT");
const buyer = users.ensureDemoAccount("BUYER");
const existing = invoices.listInvoicesForMerchant(merchant.id);

let receiptId = existing.find((invoice) => invoice.receiptId)?.receiptId || null;
let seeded = false;

if (existing.length === 0) {
  const settled = invoices.createInvoice({
    merchantId: merchant.id,
    itemDescription: "Senator Native Wear",
    amountKobo: money.parseNairaToKobo("25000"),
  });
  const paid = settlement.payWithWallet(settled.id, buyer.id);
  receiptId = paid.receiptId;

  invoices.createInvoice({
    merchantId: merchant.id,
    itemDescription: "Ankara Two-Piece",
    amountKobo: money.parseNairaToKobo("18000"),
  });
  seeded = true;
}

const merchantNow = users.findUserById(merchant.id);
const buyerNow = users.findUserById(buyer.id);

console.log("Kova demo data ready");
console.log(`Database: ${db.resolveDbPath()}`);
if (seeded) console.log("Seeded: 1 settled invoice + receipt, 1 pending invoice");
else console.log("Existing invoices found; seed skipped to avoid duplicates");
console.log(`Merchant: ${merchantNow?.business_name || merchantNow?.full_name} · ${merchant.phoneNumber} · PIN 1234 · balance ${money.formatKobo(merchantNow?.wallet_balance_kobo ?? 0)}`);
console.log(`Buyer: ${buyerNow?.full_name} · ${buyer.phoneNumber} · PIN 1234 · balance ${money.formatKobo(buyerNow?.wallet_balance_kobo ?? 0)}`);
if (receiptId) {
  console.log(`Receipt: ${receiptId}`);
  console.log(`Receipt page: /receipt/${receiptId}`);
  console.log(`Verify page: /verify/${receiptId}`);
}
