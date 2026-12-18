import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import { errorResponse } from "@/lib/errors";
import { readJsonObject, readString } from "@/lib/http";
import { authenticateUser } from "@/lib/services/users";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await readJsonObject(req);
    const user = authenticateUser(
      readString(body, "phoneNumber", "Phone number"),
      readString(body, "pin", "PIN"),
    );
    const response = NextResponse.json({ user });
    setSessionCookie(response, user.id);
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
