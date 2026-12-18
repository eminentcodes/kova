import { AppError } from "./errors";

export async function readJsonObject(req: Request): Promise<Record<string, unknown>> {
  let parsed: unknown;
  try {
    parsed = await req.json();
  } catch {
    throw new AppError("Request body must be valid JSON", 400, "bad_json");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new AppError("Request body must be a JSON object", 400, "bad_json");
  }
  return parsed as Record<string, unknown>;
}

export function readString(body: Record<string, unknown>, key: string, label: string): string {
  const value = body[key];
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") throw new AppError(`${label} is required`, 400, "missing_field");
  return value;
}

export function readOptionalString(body: Record<string, unknown>, key: string): string | undefined {
  const value = body[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") throw new AppError(`${key} must be text`, 400, "invalid_field");
  return value;
}

export function readAmount(body: Record<string, unknown>, key: string, label: string): string | number {
  const value = body[key];
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) return value;
  throw new AppError(`${label} is required`, 400, "missing_field");
}
