import type { PublicUser } from "./types";

export const SESSION_EVENT = "kova:session";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export async function api<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const init: RequestInit = {
    method: body === undefined ? "GET" : "POST",
    cache: "no-store",
    credentials: "same-origin",
    signal,
  };
  if (body !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }
  const response = await fetch(path, init);
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      isRecord(payload) && typeof payload.error === "string"
        ? payload.error
        : `Request failed (${response.status}). Please try again.`;
    throw new Error(message);
  }
  return payload as T;
}

export function messageOf(reason: unknown): string {
  if (reason instanceof Error) {
    const shortMessage = (reason as Error & { shortMessage?: string }).shortMessage;
    return shortMessage || reason.message || "Something went wrong. Please try again.";
  }
  return typeof reason === "string" && reason ? reason : "Something went wrong. Please try again.";
}

export function broadcastUser(user: PublicUser | null): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<PublicUser | null>(SESSION_EVENT, { detail: user }));
}
