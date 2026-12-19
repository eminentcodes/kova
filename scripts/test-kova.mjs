import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import jitiFactory from "jiti";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "kova-test-"));

process.env.KOVA_DB_PATH = path.join(tempDir, "kova-test.sqlite");
process.env.KOVA_QUIET = "1";
process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
delete process.env.PQC_PUBLIC_KEY_BASE64;
delete process.env.PQC_SECRET_KEY_BASE64;
delete process.env.PQC_KEY_ID;
delete process.env.PAYSTACK_SECRET_KEY;
delete process.env.TWILIO_ACCOUNT_SID;
delete process.env.TWILIO_AUTH_TOKEN;

const jiti = jitiFactory(path.join(root, "scripts", "test-kova.mjs"));
const users = jiti(path.join(root, "lib/services/users.ts"));
const invoices = jiti(path.join(root, "lib/services/invoices.ts"));
const settlement = jiti(path.join(root, "lib/services/settlement.ts"));
const receipts = jiti(path.join(root, "lib/services/receipts.ts"));
const payouts = jiti(path.join(root, "lib/services/payouts.ts"));
const whatsapp = jiti(path.join(root, "lib/services/whatsapp.ts"));
const banks = jiti(path.join(root, "lib/banks.ts"));
const sandbox = jiti(path.join(root, "lib/sandbox.ts"));
const paystack = jiti(path.join(root, "lib/paystack.ts"));
const twilio = jiti(path.join(root, "lib/twilio.ts"));
const pqc = jiti(path.join(root, "lib/pqc.ts"));
const money = jiti(path.join(root, "lib/money.ts"));
const db = jiti(path.join(root, "lib/db.ts"));

let passed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`ok ${passed} - ${name}`);
  } catch (error) {
    console.error(`not ok - ${name}`);
    console.error(error);
    process.exitCode = 1;
    throw error;
  }
}

function expectAppError(fn, code) {
  assert.throws(fn, (error) => {
    assert.equal(error?.code, code, `expected error code ${code}, got ${error?.code}`);
    return true;
  });
}

function walkFiles(dir, output = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === ".git") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, output);
    else if (entry.isFile()) output.push(full);
  }
  return output;
}

try {
  await test("money parsing and formatting use integer kobo", () => {
    assert.equal(money.parseNairaToKobo("25,000.50"), 2_500_050);
    assert.equal(money.parseNairaToKobo("₦15,000"), 1_500_000);
    assert.match(money.formatKobo(2_500_050), /^\u20a625,000\.50$/);
    assert.throws(() => money.parseNairaToKobo("0"), /greater than zero/);
    assert.throws(() => money.parseNairaToKobo("not-an-amount"), /valid Naira amount/);
  });

  await test("signup normalises phone, hashes PIN, gives buyer demo credit, and rejects duplicates", () => {
    const merchantResult = users.createUser({
      fullName: "Adeola Adebayo",
      businessName: "Adeola Tailoring Studio",
      phoneNumber: "0803 000 0001",
      pin: "1234",
      role: "MERCHANT",
    });
    assert.equal(merchantResult.user.phoneNumber, "+2348030000001");
    assert.equal(merchantResult.user.role, "MERCHANT");
    assert.equal(merchantResult.user.walletBalanceKobo, 0);
    assert.match(merchantResult.user.whatsappLinkCode, /^LINK-\d{4}$/);
    assert.match(merchantResult.whatsappDeepLink, /wa\.me/);

    const buyerResult = users.createUser({
      fullName: "Chidi Okafor",
      phoneNumber: "08030000002",
      pin: "1234",
      role: "BUYER",
    });
    assert.equal(buyerResult.user.role, "BUYER");
    assert.equal(buyerResult.user.walletBalanceKobo, money.DEMO_BUYER_CREDIT_KOBO);
    assert.equal(buyerResult.user.businessName, null);

    const loggedIn = users.authenticateUser("08030000001", "1234");
    assert.equal(loggedIn.id, merchantResult.user.id);
    expectAppError(() => users.authenticateUser("08030000001", "0000"), "invalid_credentials");
    expectAppError(
      () =>
        users.createUser({
          fullName: "Duplicate",
          businessName: "Duplicate Ltd",
          phoneNumber: "+2348030000001",
          pin: "1234",
          role: "MERCHANT",
        }),
      "account_exists",
    );

    const demo = users.ensureDemoAccount("BUYER");
    assert.equal(demo.walletBalanceKobo, money.DEMO_BUYER_CREDIT_KOBO);
    assert.equal(users.ensureDemoAccount("BUYER").id, demo.id);
  });

  const merchant = users.findUserByPhone("08030000001");
  const buyer = users.findUserByPhone("08030000002");
  assert.ok(merchant && buyer);

  let settledReceiptId = "";
  let settledInvoiceId = "";

  await test("merchant creates a locked Naira invoice and rejects invalid amounts", () => {
    const invoice = invoices.createInvoice({
      merchantId: merchant.id,
      itemDescription: "  Senator   Native Wear ",
      amountKobo: money.parseNairaToKobo("25000"),
    });
    assert.equal(invoice.status, "PENDING");
    assert.equal(invoice.amountKobo, 2_500_000);
    assert.equal(invoice.itemDescription, "Senator Native Wear");
    assert.equal(invoice.merchantName, "Adeola Tailoring Studio");
    expectAppError(
      () => invoices.createInvoice({ merchantId: merchant.id, itemDescription: "Tiny", amountKobo: 500 }),
      "invalid_amount",
    );
  });

  await test("wallet settlement is atomic, idempotent, and blocks self-payment and insufficient funds", () => {
    const invoice = invoices.createInvoice({
      merchantId: merchant.id,
      itemDescription: "Senator Native Wear",
      amountKobo: 2_500_000,
    });
    const merchantBefore = users.findUserById(merchant.id).wallet_balance_kobo;
    const buyerBefore = users.findUserById(buyer.id).wallet_balance_kobo;

    const settled = settlement.payWithWallet(invoice.id, buyer.id);
    assert.equal(settled.invoice.status, "SETTLED");
    assert.equal(settled.invoice.paymentRail, "KOVA_WALLET");
    assert.equal(settled.alreadySettled, false);
    assert.match(settled.receiptId, /^RCP-\d{4}$/);
    assert.equal(users.findUserById(buyer.id).wallet_balance_kobo, buyerBefore - 2_500_000);
    assert.equal(users.findUserById(merchant.id).wallet_balance_kobo, merchantBefore + 2_500_000);

    const again = settlement.payWithWallet(invoice.id, buyer.id);
    assert.equal(again.alreadySettled, true);
    assert.equal(again.receiptId, settled.receiptId);
    assert.equal(users.findUserById(buyer.id).wallet_balance_kobo, buyerBefore - 2_500_000);
    assert.equal(users.findUserById(merchant.id).wallet_balance_kobo, merchantBefore + 2_500_000);

    settledReceiptId = settled.receiptId;
    settledInvoiceId = invoice.id;

    const selfInvoice = invoices.createInvoice({
      merchantId: merchant.id,
      itemDescription: "Self payment test",
      amountKobo: 100_000,
    });
    expectAppError(() => settlement.payWithWallet(selfInvoice.id, merchant.id), "self_payment");

    const expensive = invoices.createInvoice({
      merchantId: merchant.id,
      itemDescription: "Expensive item",
      amountKobo: 20_000_000,
    });
    const buyerMid = users.findUserById(buyer.id).wallet_balance_kobo;
    expectAppError(() => settlement.payWithWallet(expensive.id, buyer.id), "insufficient_funds");
    assert.equal(users.findUserById(buyer.id).wallet_balance_kobo, buyerMid);
    assert.equal(invoices.getInvoiceView(expensive.id).status, "PENDING");
  });

  await test("ML-DSA-65 receipts verify, reject edited amounts, and detect canonical mutation", () => {
    const publicInfo = pqc.getPqcPublicInfo();
    assert.equal(publicInfo.algorithm, "ML-DSA-65");
    assert.equal(Buffer.from(publicInfo.publicKey, "base64").length, 1952);

    const view = receipts.getReceiptView(settledReceiptId);
    assert.equal(view.invoiceId, settledInvoiceId);
    assert.equal(view.merchantName, "Adeola Tailoring Studio");
    assert.equal(view.amountKobo, 2_500_000);
    assert.equal(view.algorithm, "ML-DSA-65");

    const valid = receipts.verifyReceipt(settledReceiptId);
    assert.equal(valid.found, true);
    assert.equal(valid.valid, true);
    assert.equal(valid.tampered, false);

    const tampered = receipts.verifyReceipt(settledReceiptId, { tamperedAmountKobo: 25_000_000 });
    assert.equal(tampered.valid, false);
    assert.equal(tampered.tampered, true);
    assert.equal(tampered.testMode, true);
    assert.match(tampered.reason, /signature/i);

    const missing = receipts.verifyReceipt("RCP-0000");
    assert.equal(missing.found, false);
    assert.equal(missing.valid, false);

    const invoice = invoices.createInvoice({
      merchantId: merchant.id,
      itemDescription: "Canonical mutation test",
      amountKobo: 500_000,
    });
    const paid = settlement.payWithWallet(invoice.id, buyer.id);
    const row = db.queryOne("SELECT canonical_payload FROM receipts WHERE id = ?", paid.receiptId);
    const mutated = row.canonical_payload.replace("500000", "999999");
    db.execute("UPDATE receipts SET canonical_payload = ? WHERE id = ?", mutated, paid.receiptId);
    const failed = receipts.verifyReceipt(paid.receiptId);
    assert.equal(failed.valid, false);
    assert.equal(failed.tampered, false);
  });

  await test("sandbox bank transfer settles a pending invoice and issues a receipt", () => {
    const invoice = invoices.createInvoice({
      merchantId: merchant.id,
      itemDescription: "Proxy bank transfer",
      amountKobo: 1_200_000,
    });
    const account = sandbox.sandboxVirtualAccount(invoice.id);
    assert.match(account.accountNumber, /^9021\d{6}$/);
    assert.match(account.reference, /^SBX-INV-/);
    const before = users.findUserById(merchant.id).wallet_balance_kobo;
    const settled = settlement.confirmBankTransfer(invoice.id, {
      gatewayRef: account.reference,
      payerName: "Proxy Payer",
    });
    assert.equal(settled.invoice.status, "SETTLED");
    assert.equal(settled.invoice.paymentRail, "BANK_TRANSFER");
    assert.equal(settled.invoice.payerName, "Proxy Payer");
    assert.equal(users.findUserById(merchant.id).wallet_balance_kobo, before + 1_200_000);
    assert.equal(receipts.verifyReceipt(settled.receiptId).valid, true);
    assert.equal(receipts.getReceiptView(settled.receiptId).paymentRail, "BANK_TRANSFER");
  });

  await test("bank resolution and withdrawal sandbox debit, record, reject excess, and refund failures", async () => {
    const resolved = await banks.resolveBankAccount("058", "0123456789");
    assert.equal(resolved.bankName, "GTBank");
    assert.equal(resolved.sandbox, true);
    assert.match(resolved.accountName, /^[A-Z]+ [A-Z]+$/);

    const before = users.findUserById(merchant.id).wallet_balance_kobo;
    const result = await payouts.requestWithdrawal(merchant.id, {
      amountKobo: 100_000,
      bankCode: "058",
      accountNumber: "0123456789",
    });
    assert.equal(result.sandbox, true);
    assert.equal(result.payout.status, "SUCCESS");
    assert.equal(result.payout.amountKobo, 100_000);
    assert.equal(users.findUserById(merchant.id).wallet_balance_kobo, before - 100_000);
    assert.ok(payouts.listPayouts(merchant.id).some((row) => row.id === result.payout.id));

    const current = users.findUserById(merchant.id).wallet_balance_kobo;
    await assert.rejects(
      () =>
        payouts.requestWithdrawal(merchant.id, {
          amountKobo: current + 100_000,
          bankCode: "058",
          accountNumber: "0123456789",
        }),
      (error) => error?.code === "insufficient_funds",
    );

    const refundBefore = users.findUserById(merchant.id).wallet_balance_kobo;
    db.execute("UPDATE payouts SET status = 'PROCESSING' WHERE id = ?", result.payout.id);
    assert.equal(payouts.markPayoutFailed(result.payout.id, "Simulated bank failure"), true);
    assert.equal(users.findUserById(merchant.id).wallet_balance_kobo, refundBefore + 100_000);
    assert.equal(payouts.listPayouts(merchant.id).find((row) => row.id === result.payout.id)?.status, "FAILED");
  });

  await test("WhatsApp links accounts, creates invoices, onboards unknown senders, and queues receipts", async () => {
    const merchantRow = users.findUserById(merchant.id);
    const linkReply = await whatsapp.handleWhatsAppMessage({
      from: `whatsapp:${merchant.phone_number}`,
      body: merchantRow.whatsapp_link_code,
    });
    assert.equal(linkReply.action, "linked", `${linkReply.reply} | code=${merchantRow.whatsapp_link_code}`);
    assert.equal(linkReply.linked, true);
    const linked = users.findUserById(merchant.id);
    assert.equal(linked.whatsapp_linked, 1);
    assert.equal(linked.whatsapp_link_code, null);

    const invoiceReply = await whatsapp.handleWhatsAppMessage({
      from: `whatsapp:${merchant.phone_number}`,
      body: "Invoice 25000 Senator Native Wear",
    });
    assert.equal(invoiceReply.action, "invoice_created");
    assert.ok(invoiceReply.invoiceId);
    assert.match(invoiceReply.reply, /\/pay\/INV-/);
    const created = invoices.getInvoiceView(invoiceReply.invoiceId);
    assert.equal(created.amountKobo, 2_500_000);
    assert.equal(created.itemDescription, "Senator Native Wear");

    const unknownPhone = "+2348099999999";
    const onboarded = await whatsapp.handleWhatsAppMessage({
      from: `whatsapp:${unknownPhone}`,
      body: "Hi",
      profileName: "New Vendor",
    });
    assert.equal(onboarded.action, "onboarded");
    assert.equal(onboarded.linked, true);
    assert.ok(onboarded.userId);
    assert.match(onboarded.reply, /PIN:/);
    const newMerchant = users.findUserByPhone(unknownPhone);
    assert.equal(newMerchant.role, "MERCHANT");
    assert.equal(newMerchant.whatsapp_linked, 1);

    const renamed = await whatsapp.handleWhatsAppMessage({
      from: `whatsapp:${unknownPhone}`,
      body: "Business Adeola Bespoke",
    });
    assert.equal(renamed.action, "business_updated");
    assert.equal(users.findUserById(newMerchant.id).business_name, "Adeola Bespoke");

    const settled = settlement.payWithWallet(invoiceReply.invoiceId, buyer.id);
    const notifications = await whatsapp.notifySettledReceipt({
      invoiceId: invoiceReply.invoiceId,
      receiptId: settled.receiptId,
    });
    assert.ok(notifications.deliveries.length >= 1);
    assert.ok(notifications.deliveries.every((delivery) => delivery.ok && delivery.simulated));
  });

  await test("Paystack HMAC and Twilio signatures reject altered payloads", () => {
    const secret = "sk_test_demo_secret";
    const raw = JSON.stringify({ event: "charge.success", data: { reference: "KOVA-1" } });
    const signature = paystack.computePaystackSignature(raw, secret);
    assert.equal(paystack.verifyWebhookSignature(raw, signature, secret), true);
    assert.equal(paystack.verifyWebhookSignature(`${raw} `, signature, secret), false);
    assert.equal(paystack.verifyWebhookSignature(raw, null, secret), false);

    const token = "twilio-test-token";
    const url = "http://localhost:3000/api/webhooks/whatsapp";
    const params = { From: "whatsapp:+2348030000001", Body: "Hi" };
    const twilioSignature = twilio.computeTwilioSignature(url, params, token);
    process.env.TWILIO_ACCOUNT_SID = "ACtest";
    process.env.TWILIO_AUTH_TOKEN = token;
    assert.equal(twilio.validateTwilioSignature(url, params, twilioSignature), true);
    assert.equal(twilio.validateTwilioSignature(url, { ...params, Body: "Invoice 25000" }, twilioSignature), false);
    assert.equal(twilio.validateTwilioSignature(url, params, null), false);
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
  });

  await test("live Paystack and Twilio adapters complete checkout, payout sync, and WhatsApp delivery", async () => {
    const state = {
      transactions: new Map(),
      transfers: new Map(),
      messages: [],
      nextTransferStatus: "pending",
      failNextMessage: false,
    };

    const server = http.createServer(async (req, res) => {
      const url = new URL(req.url, "http://127.0.0.1");
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const raw = Buffer.concat(chunks).toString("utf8");
      const json = (status, payload) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(payload));
      };

      if (url.pathname === "/bank" && req.method === "GET") {
        return json(200, {
          status: true,
          message: "ok",
          data: [
            { name: "Mock Test Bank", code: "999" },
            { name: "GTBank", code: "058" },
          ],
        });
      }
      if (url.pathname === "/bank/resolve" && req.method === "GET") {
        return json(200, {
          status: true,
          message: "ok",
          data: {
            account_name: "MOCK ACCOUNT HOLDER",
            account_number: url.searchParams.get("account_number"),
          },
        });
      }
      if (url.pathname === "/transaction/initialize" && req.method === "POST") {
        const body = JSON.parse(raw);
        state.transactions.set(body.reference, {
          status: "success",
          amount: Number(body.amount),
          reference: body.reference,
          currency: "NGN",
          metadata: body.metadata,
          customer: { first_name: "Mock", last_name: "Payer", email: body.email },
        });
        return json(200, {
          status: true,
          message: "ok",
          data: {
            authorization_url: `https://checkout.paystack.com/${body.reference}`,
            access_code: "mock_access",
            reference: body.reference,
          },
        });
      }
      if (url.pathname.startsWith("/transaction/verify/") && req.method === "GET") {
        const reference = decodeURIComponent(url.pathname.slice("/transaction/verify/".length));
        const transaction = state.transactions.get(reference);
        if (!transaction) return json(400, { status: false, message: "Transaction not found" });
        return json(200, { status: true, message: "ok", data: transaction });
      }
      if (url.pathname === "/transferrecipient" && req.method === "POST") {
        return json(200, { status: true, message: "ok", data: { recipient_code: "RCP_mock_1" } });
      }
      if (url.pathname === "/transfer" && req.method === "POST") {
        const body = JSON.parse(raw);
        const code = `TRF_${state.transfers.size + 1}`;
        state.transfers.set(body.reference, {
          status: state.nextTransferStatus,
          reference: body.reference,
          transfer_code: code,
          amount: Number(body.amount),
          reason: body.reason,
        });
        return json(200, {
          status: true,
          message: "ok",
          data: { transfer_code: code, reference: body.reference, status: state.nextTransferStatus },
        });
      }
      if (url.pathname.startsWith("/transfer/verify/") && req.method === "GET") {
        const reference = decodeURIComponent(url.pathname.slice("/transfer/verify/".length));
        const transfer = state.transfers.get(reference);
        if (!transfer) return json(400, { status: false, message: "Transfer not found" });
        return json(200, { status: true, message: "ok", data: transfer });
      }
      if (url.pathname === "/2010-04-01/Accounts/ACmock/Messages.json" && req.method === "POST") {
        if (state.failNextMessage) {
          state.failNextMessage = false;
          res.writeHead(500, { "Content-Type": "text/plain" });
          res.end("mock twilio failure");
          return;
        }
        const form = new URLSearchParams(raw);
        state.messages.push({
          from: form.get("From"),
          to: form.get("To"),
          body: form.get("Body"),
        });
        return json(201, { sid: "SM_mock", status: "queued" });
      }
      return json(404, { status: false, message: `Unhandled mock route ${req.method} ${url.pathname}` });
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const port = server.address().port;
    const mockBase = `http://127.0.0.1:${port}`;

    const savedEnv = {
      PAYSTACK_SECRET_KEY: process.env.PAYSTACK_SECRET_KEY,
      PAYSTACK_BASE_URL: process.env.PAYSTACK_BASE_URL,
      TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
      TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
      TWILIO_WHATSAPP_FROM: process.env.TWILIO_WHATSAPP_FROM,
      TWILIO_API_BASE_URL: process.env.TWILIO_API_BASE_URL,
    };
    try {
      process.env.PAYSTACK_SECRET_KEY = "sk_test_mock_key";
      process.env.PAYSTACK_BASE_URL = mockBase;
      process.env.TWILIO_ACCOUNT_SID = "ACmock";
      process.env.TWILIO_AUTH_TOKEN = "mock_token";
      process.env.TWILIO_WHATSAPP_FROM = "whatsapp:+14155238886";
      process.env.TWILIO_API_BASE_URL = mockBase;
      banks.clearBankCache();

      assert.equal(paystack.paystackMode(), "test");
      const liveBanks = await banks.listSupportedBanks();
      assert.ok(liveBanks.some((bank) => bank.code === "999" && bank.name === "Mock Test Bank"));
      const resolved = await banks.resolveBankAccount("999", "0123456789");
      assert.equal(resolved.sandbox, false);
      assert.equal(resolved.accountName, "MOCK ACCOUNT HOLDER");

      const invoice = invoices.createInvoice({
        merchantId: merchant.id,
        itemDescription: "Live rail test",
        amountKobo: 1_500_000,
      });
      const reference = `KOVA-${invoice.id}-MOCK01`;
      const initialized = await paystack.initializeTransaction({
        email: "buyer@example.com",
        amountKobo: 1_500_000,
        reference,
        callbackUrl: `http://localhost:3000/pay/${invoice.id}`,
        metadata: { invoiceId: invoice.id, payerName: "Remote Parent", payerPhone: "+2348030000002" },
      });
      assert.match(initialized.authorizationUrl, /checkout\.paystack\.com/);
      invoices.setInvoiceGatewayRef(invoice.id, initialized.reference);
      const verifiedTx = await paystack.verifyTransaction(initialized.reference);
      assert.equal(verifiedTx.status, "success");
      assert.equal(verifiedTx.amount, 1_500_000);
      const settledLive = settlement.confirmBankTransfer(invoice.id, {
        gatewayRef: verifiedTx.reference,
        payerName: "Remote Parent",
        payerPhone: "+2348030000002",
      });
      assert.equal(settledLive.invoice.status, "SETTLED");
      assert.equal(settledLive.invoice.paymentRail, "BANK_TRANSFER");
      assert.equal(invoices.getInvoicePayerPhone(invoice.id), "+2348030000002");

      const notified = await whatsapp.notifySettledReceipt({
        invoiceId: invoice.id,
        receiptId: settledLive.receiptId,
      });
      assert.ok(notified.deliveries.some((delivery) => !delivery.simulated && delivery.ok));
      assert.ok(
        state.messages.some(
          (message) => message.to === "whatsapp:+2348030000002" && message.body.includes("ML-DSA-65"),
        ),
      );
      const sent = await twilio.sendWhatsAppMessage("+2348030000001", "Twilio live test");
      assert.deepEqual(sent, { ok: true, simulated: false });
      assert.equal(state.messages.at(-1).from, "whatsapp:+14155238886");
      state.failNextMessage = true;
      const failedSend = await twilio.sendWhatsAppMessage("+2348030000001", "Will fail");
      assert.equal(failedSend.ok, false);
      assert.equal(failedSend.simulated, false);

      const beforePayout = users.findUserById(merchant.id).wallet_balance_kobo;
      state.nextTransferStatus = "pending";
      const pendingPayout = await payouts.requestWithdrawal(merchant.id, {
        amountKobo: 200_000,
        bankCode: "999",
        accountNumber: "0123456789",
      });
      assert.equal(pendingPayout.sandbox, false);
      assert.equal(pendingPayout.payout.status, "PROCESSING");
      assert.equal(users.findUserById(merchant.id).wallet_balance_kobo, beforePayout - 200_000);
      assert.match(pendingPayout.payout.transferRef || "", /^KOVA-WDR-/);
      state.transfers.get(pendingPayout.payout.transferRef).status = "success";
      await payouts.syncPendingPayouts(merchant.id);
      assert.equal(
        payouts.listPayouts(merchant.id).find((payout) => payout.id === pendingPayout.payout.id)?.status,
        "SUCCESS",
      );

      const beforeFailed = users.findUserById(merchant.id).wallet_balance_kobo;
      state.nextTransferStatus = "failed";
      const failedPayout = await payouts.requestWithdrawal(merchant.id, {
        amountKobo: 150_000,
        bankCode: "999",
        accountNumber: "0123456789",
      });
      assert.equal(failedPayout.payout.status, "FAILED");
      assert.equal(users.findUserById(merchant.id).wallet_balance_kobo, beforeFailed);

      const savedAppUrl = process.env.NEXT_PUBLIC_APP_URL;
      delete process.env.NEXT_PUBLIC_APP_URL;
      try {
        const req = new Request("http://127.0.0.1:3000/api/webhooks/whatsapp?foo=1", {
          headers: { "x-forwarded-proto": "https", "x-forwarded-host": "kova.example" },
        });
        assert.equal(twilio.twilioWebhookUrl(req), "https://kova.example/api/webhooks/whatsapp?foo=1");
      } finally {
        process.env.NEXT_PUBLIC_APP_URL = savedAppUrl;
      }
    } finally {
      for (const [key, value] of Object.entries(savedEnv)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      banks.clearBankCache();
      await new Promise((resolve) => server.close(resolve));
    }
  });

  await test("repository source contains no blockchain or chain-era identifiers", () => {
    const forbidden = new RegExp(
      [
        "aevum",
        "qday",
        "tusd8",
        "tqday",
        "viem",
        "solidity",
        "relayer",
        "chainid",
        "on-chain",
        "erc-3009",
        "eip-3009",
        "linkdrop",
        "walletprovider",
        "publicclient",
        "explorertx",
        "smart contract",
        "testnet",
        "network fee",
        "blockchain",
        "gas token",
      ].join("|"),
      "i",
    );
    const roots = ["app", "components", "lib", "scripts"].map((part) => path.join(root, part));
    const files = [
      ...roots.flatMap((dir) => (fs.existsSync(dir) ? walkFiles(dir) : [])),
      path.join(root, "package.json"),
    ].filter((file) => {
      const base = path.basename(file);
      return (
        !file.endsWith("test-kova.mjs") &&
        /\.(ts|tsx|js|mjs|cjs|json|css)$/.test(file)
      );
    });
    const hits = [];
    for (const file of files) {
      const text = fs.readFileSync(file, "utf8");
      const match = forbidden.exec(text);
      if (match) hits.push(`${path.relative(root, file)}: ${match[0]}`);
    }
    assert.deepEqual(hits, []);
  });

  console.log(`\n${passed} tests passed`);
} finally {
  db.closeDb();
  fs.rmSync(tempDir, { recursive: true, force: true });
}
