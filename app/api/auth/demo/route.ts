import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import { AppError, errorResponse } from "@/lib/errors";
import { readJsonObject, readString } from "@/lib/http";
import { ensureDemoAccount } from "@/lib/services/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    if (process.env.KOVA_DISABLE_DEMO === "1") {
      throw new AppError("Demo sign-in is disabled on this deployment", 403, "demo_disabled");
    }
    const body = await readJsonObject(req);
    const role = readString(body, "role", "Account type").toUpperCase();
    if (role !== "MERCHANT" && role !== "BUYER") {
      throw new AppError("Choose the demo merchant or demo buyer account", 400, "invalid_role");
    }
    const user = ensureDemoAccount(role);
    const response = NextResponse.json({ user });
    setSessionCookie(response, user.id);
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
