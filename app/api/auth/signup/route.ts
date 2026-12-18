import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import { errorResponse } from "@/lib/errors";
import { readJsonObject, readOptionalString, readString } from "@/lib/http";
import { createUser } from "@/lib/services/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await readJsonObject(req);
    const result = createUser({
      fullName: readString(body, "fullName", "Full name"),
      businessName: readOptionalString(body, "businessName") ?? null,
      phoneNumber: readString(body, "phoneNumber", "Phone number"),
      pin: readString(body, "pin", "PIN"),
      role: readString(body, "role", "Account type"),
    });
    const response = NextResponse.json(
      {
        user: result.user,
        whatsappLinkCode: result.user.whatsappLinkCode,
        whatsappDeepLink: result.whatsappDeepLink,
      },
      { status: 201 },
    );
    setSessionCookie(response, result.user.id);
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
