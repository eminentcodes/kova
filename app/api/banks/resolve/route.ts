import { NextResponse } from "next/server";
import { resolveBankAccount } from "@/lib/banks";
import { errorResponse } from "@/lib/errors";
import { readJsonObject, readString } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await readJsonObject(req);
    const resolved = await resolveBankAccount(
      readString(body, "bankCode", "Bank"),
      readString(body, "accountNumber", "Account number"),
    );
    return NextResponse.json(resolved);
  } catch (error) {
    return errorResponse(error);
  }
}
