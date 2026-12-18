import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { readJsonObject, readOptionalString, readString } from "@/lib/http";
import { handleWhatsAppMessage } from "@/lib/services/whatsapp";
import { findUserById, toPublicUser } from "@/lib/services/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const user = await requireApiUser();
    const body = await readJsonObject(req);
    const message = readString(body, "message", "Message").trim();
    if (message.length < 1 || message.length > 500) {
      throw new AppError("Message must be 1 to 500 characters", 400, "invalid_message");
    }
    const overrideFrom = readOptionalString(body, "from")?.trim();
    const from = overrideFrom || user.whatsappNumber || user.phoneNumber;
    const result = await handleWhatsAppMessage({
      from: from.startsWith("whatsapp:") ? from : `whatsapp:${from}`,
      body: message,
      profileName: user.fullName,
    });
    const updated = findUserById(user.id);
    return NextResponse.json({
      reply: result.reply,
      action: result.action,
      linked: result.linked ?? false,
      invoiceId: result.invoiceId ?? null,
      invoicePath: result.invoiceId ? `/pay/${result.invoiceId}` : null,
      currentUser: updated ? toPublicUser(updated) : null,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
