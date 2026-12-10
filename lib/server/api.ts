import { NextResponse } from "next/server";
import { isHex, type Hex } from "viem";

export function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

export function hex32(value: unknown): value is Hex {
  return typeof value === "string" && isHex(value) && value.length === 66;
}

export function uintString(value: unknown): value is string {
  return typeof value === "string" && /^\d{1,78}$/.test(value);
}

export function positiveAmount(value: unknown): value is string {
  return uintString(value) && BigInt(value) > 0n;
}

export function noStore<T>(body: T, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
