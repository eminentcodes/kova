import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { AppError } from "./errors";
import { SESSION_COOKIE, SESSION_TTL_SECONDS, createSessionToken, verifySessionToken } from "./session";
import { findUserById, toPublicUser } from "./services/users";
import type { PublicUser } from "./types";

function cookieIsSecure(): boolean {
  return process.env.NODE_ENV === "production" && process.env.KOVA_COOKIE_INSECURE !== "1";
}

export async function getSessionUser(): Promise<PublicUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;
  const row = findUserById(payload.uid);
  return row ? toPublicUser(row) : null;
}

export async function requireApiUser(): Promise<PublicUser> {
  const user = await getSessionUser();
  if (!user) throw new AppError("Sign in to continue", 401, "unauthorized");
  return user;
}

export function setSessionCookie(response: NextResponse, userId: string): void {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: createSessionToken(userId),
    httpOnly: true,
    sameSite: "lax",
    secure: cookieIsSecure(),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    secure: cookieIsSecure(),
    path: "/",
    maxAge: 0,
  });
}
