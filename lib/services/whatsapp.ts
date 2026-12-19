import { AppError } from "../errors";
import { collapseSpaces } from "../format";
import { formatKobo, MoneyError, parseNairaToKobo } from "../money";
import { formatNigerianPhone, normalizeWhatsAppAddress, PhoneError } from "../phone";
import { queryOne } from "../db";
import { sendWhatsAppMessage } from "../twilio";
import type { ReceiptNotificationResult, UserRow } from "../types";
import { getAppUrl, payUrl, verifyUrl } from "../urls";
import {
  findUserByPhone,
  findUserByWhatsAppNumber,
  linkWhatsAppByCode,
  linkWhatsAppByPhone,
  onboardWhatsAppMerchant,
  toPublicUser,
  updateBusinessName,
} from "./users";
import { createInvoice, getInvoicePayerPhone, getInvoiceView } from "./invoices";
import { getReceiptView } from "./receipts";

export interface WhatsAppInbound {
  from: string;
  body: string;
  profileName?: string;
}

export interface WhatsAppReply {
  reply: string;
  action:
    | "linked"
    | "existing_linked"
    | "onboarded"
    | "invoice_created"
    | "business_updated"
    | "balance"
    | "help"
    | "error";
  linked?: boolean;
  userId?: string;
  invoiceId?: string;
  businessName?: string;
}

const LINK_CODE_PATTERN = /^LINK-[A-Z0-9]{4}$/i;
const INVOICE_PATTERN = /^(?:invoice|bill)\s+₦?([\d,]+(?:\.\d{1,2})?)\s+(?:for\s+)?(.+)$/i;
const BUSINESS_PATTERN = /^business\s+(.+)$/i;
const GREETING_PATTERN = /^(hi|hello|hey|start|menu|help)\b/i;
const BALANCE_PATTERN = /^(balance|wallet)$/i;

function merchantHelp(): string {
  return [
    "Commands you can send:",
    "Invoice 25000 Senator Native Wear",
    "Business Adeola Bespoke",
    "Balance",
    "",
    `Dashboard: ${getAppUrl()}/dashboard`,
  ].join("\n");
}

function buyerHelp(): string {
  return [
    "Send Balance to check your Kova Wallet.",
    `Open your dashboard to pay an invoice: ${getAppUrl()}/dashboard`,
  ].join("\n");
}

function linkedReply(user: { businessName: string | null; fullName: string; role: string }): string {
  const label = user.businessName || user.fullName;
  if (user.role === "MERCHANT") {
    return [
      `WhatsApp linked to ${label}.`,
      "",
      "Create a Naira invoice anytime:",
      "Invoice 25000 Senator Native Wear",
    ].join("\n");
  }
  return [`WhatsApp linked to ${label}.`, "", "You will receive ML-DSA-65 signed receipts here after checkout."].join("\n");
}

export async function handleWhatsAppMessage(input: WhatsAppInbound): Promise<WhatsAppReply> {
  const body = collapseSpaces(String(input.body ?? ""));
  let sender: string;
  try {
    sender = normalizeWhatsAppAddress(input.from);
  } catch (error) {
    if (error instanceof PhoneError) {
      return {
        reply: "Kova supports Nigerian mobile numbers (+234). Send from a Nigerian WhatsApp number to continue.",
        action: "error",
        linked: false,
      };
    }
    throw error;
  }

  if (!body) {
    return { reply: "Send Hi to see what Kova can do on WhatsApp.", action: "help" };
  }

  if (LINK_CODE_PATTERN.test(body)) {
    try {
      const user = linkWhatsAppByCode(body, sender);
      return {
        reply: linkedReply(user),
        action: "linked",
        linked: true,
        userId: user.id,
        businessName: user.businessName ?? undefined,
      };
    } catch (error) {
      if (error instanceof AppError) {
        return { reply: error.message, action: "error", linked: false };
      }
      throw error;
    }
  }

  const linkedUser = findUserByWhatsAppNumber(sender);
  if (!linkedUser) {
    if (GREETING_PATTERN.test(body)) {
      try {
        const existing = findUserByPhone(sender);
        if (existing) {
          const linked = linkWhatsAppByPhone(sender);
          if (linked) {
            return {
              reply: linkedReply(linked),
              action: "existing_linked",
              linked: true,
              userId: linked.id,
              businessName: linked.businessName ?? undefined,
            };
          }
        }
        const onboarded = onboardWhatsAppMerchant(sender, input.profileName);
        if (!onboarded.created) {
          return {
            reply: linkedReply(onboarded.user),
            action: "existing_linked",
            linked: true,
            userId: onboarded.user.id,
            businessName: onboarded.user.businessName ?? undefined,
          };
        }
        const lines = [
          "Merchant profile created for My Business.",
          "",
          `Dashboard: ${getAppUrl()}/login`,
          `Phone: ${formatNigerianPhone(sender)}`,
          `PIN: ${onboarded.pin}`,
          "",
          "Create your first Naira invoice here:",
          "Invoice 25000 Senator Native Wear",
          "",
          "Rename your business anytime with:",
          "Business Adeola Tailoring Studio",
        ];
        return {
          reply: lines.join("\n"),
          action: "onboarded",
          linked: true,
          userId: onboarded.user.id,
        };
      } catch (error) {
        if (error instanceof AppError) return { reply: error.message, action: "error", linked: false };
        throw error;
      }
    }
    return {
      reply: [
        "This WhatsApp number is not linked to a Kova account yet.",
        "",
        "Send Hi to create a merchant profile in seconds,",
        "or open your Kova dashboard and send your LINK-XXXX code here.",
      ].join("\n"),
      action: "error",
      linked: false,
    };
  }

  const user = toPublicUser(linkedUser);

  const invoiceMatch = INVOICE_PATTERN.exec(body);
  if (invoiceMatch) {
    if (user.role !== "MERCHANT") {
      return {
        reply: "Only merchant accounts can create invoices. Use your merchant's payment link to pay.",
        action: "error",
        linked: true,
        userId: user.id,
      };
    }
    let amountKobo: number;
    try {
      amountKobo = parseNairaToKobo(invoiceMatch[1]);
    } catch (error) {
      const message = error instanceof MoneyError ? error.message : "Enter a valid Naira amount";
      return { reply: message, action: "error", linked: true, userId: user.id };
    }
    try {
      const invoice = createInvoice({
        merchantId: user.id,
        itemDescription: invoiceMatch[2],
        amountKobo,
      });
      const reply = [
        "Kova invoice ready",
        `Business: ${invoice.merchantName}`,
        `Item: ${invoice.itemDescription}`,
        `Amount: ${formatKobo(invoice.amountKobo)}`,
        `Ref: ${invoice.id}`,
        "",
        "Share this payment link with the buyer or proxy payer:",
        payUrl(invoice.id),
      ].join("\n");
      return {
        reply,
        action: "invoice_created",
        linked: true,
        userId: user.id,
        invoiceId: invoice.id,
        businessName: invoice.merchantName,
      };
    } catch (error) {
      if (error instanceof AppError) return { reply: error.message, action: "error", linked: true, userId: user.id };
      throw error;
    }
  }

  const businessMatch = BUSINESS_PATTERN.exec(body);
  if (businessMatch) {
    if (user.role !== "MERCHANT") {
      return { reply: "Only merchant accounts have a business name.", action: "error", linked: true, userId: user.id };
    }
    try {
      const updated = updateBusinessName(user.id, businessMatch[1]);
      return {
        reply: `Business name updated to ${updated.businessName}.`,
        action: "business_updated",
        linked: true,
        userId: user.id,
        businessName: updated.businessName ?? undefined,
      };
    } catch (error) {
      if (error instanceof AppError) return { reply: error.message, action: "error", linked: true, userId: user.id };
      throw error;
    }
  }

  if (BALANCE_PATTERN.test(body)) {
    return {
      reply: `Kova Wallet balance: ${formatKobo(user.walletBalanceKobo)}`,
      action: "balance",
      linked: true,
      userId: user.id,
    };
  }

  if (GREETING_PATTERN.test(body)) {
    return {
      reply: user.role === "MERCHANT" ? merchantHelp() : buyerHelp(),
      action: "help",
      linked: true,
      userId: user.id,
    };
  }

  return {
    reply: ["I did not recognise that command.", "", user.role === "MERCHANT" ? merchantHelp() : buyerHelp()].join("\n"),
    action: "help",
    linked: true,
    userId: user.id,
  };
}

export async function notifySettledReceipt(input: {
  invoiceId: string;
  receiptId: string;
}): Promise<ReceiptNotificationResult> {
  try {
    const invoice = getInvoiceView(input.invoiceId);
    const receipt = getReceiptView(input.receiptId);
    const merchant = queryOne<UserRow>("SELECT * FROM users WHERE id = ?", invoice.merchantId);
    const message = [
      "PAYMENT VERIFIED & SETTLED",
      `Receipt: ${receipt.id}`,
      `Business: ${receipt.merchantName}`,
      `Item: ${receipt.itemDescription}`,
      `Amount: ${formatKobo(receipt.amountKobo)}`,
      "Security: ML-DSA-65 signed",
      "",
      `Verify authenticity: ${verifyUrl(receipt.id)}`,
    ].join("\n");

    const targets = new Set<string>();
    if (merchant?.whatsapp_linked === 1 && merchant.whatsapp_number) targets.add(merchant.whatsapp_number);
    if (invoice.payerId) {
      const payer = queryOne<UserRow>("SELECT * FROM users WHERE id = ?", invoice.payerId);
      if (payer?.whatsapp_linked === 1 && payer.whatsapp_number) targets.add(payer.whatsapp_number);
    }
    const payerPhone = getInvoicePayerPhone(invoice.id);
    if (payerPhone) targets.add(payerPhone);
    const deliveries: ReceiptNotificationResult["deliveries"] = [];
    for (const to of targets) {
      const sent = await sendWhatsAppMessage(to, message);
      deliveries.push({
        to,
        simulated: sent.simulated,
        ok: sent.ok,
        ...(sent.error ? { error: sent.error } : {}),
      });
    }
    return { deliveries };
  } catch (error) {
    console.error("[kova:whatsapp] receipt notification failed", error);
    return { deliveries: [] };
  }
}
