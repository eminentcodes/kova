import { NextResponse } from "next/server";

export class AppError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 400, code = "bad_request") {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
  }
}

export function errorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
  }
  if (error instanceof SyntaxError) {
    return NextResponse.json({ error: "Request body must be valid JSON", code: "bad_json" }, { status: 400 });
  }
  console.error("[kova] unexpected error", error);
  return NextResponse.json({ error: "Something went wrong on our side", code: "internal_error" }, { status: 500 });
}

export function assert(condition: unknown, message: string, status = 400, code = "bad_request"): asserts condition {
  if (!condition) throw new AppError(message, status, code);
}
