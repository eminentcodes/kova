import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { base64UrlDecode, base64UrlEncode } from "./format";
import { getMeta, setMeta } from "./db";

export const SESSION_COOKIE = "kova_session";
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

interface SessionPayload {
  uid: string;
  exp: number;
}

function sessionSecret(): string {
  const env = process.env.SESSION_SECRET?.trim();
  if (env && env.length >= 16) return env;
  let stored = getMeta("session_secret");
  if (!stored) {
    stored = randomBytes(32).toString("hex");
    setMeta("session_secret", stored);
  }
  return stored;
}

function sign(value: string, secret: string): string {
  const digest = createHmac("sha256", secret).update(value).digest();
  return digest.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function createSessionToken(userId: string, ttlSeconds = SESSION_TTL_SECONDS): string {
  const payload: SessionPayload = {
    uid: userId,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  return `${encoded}.${sign(encoded, sessionSecret())}`;
}

export function verifySessionToken(token: string | null | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  const expected = sign(encoded, sessionSecret());
  const givenBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (givenBuffer.length !== expectedBuffer.length) return null;
  if (!timingSafeEqual(givenBuffer, expectedBuffer)) return null;
  try {
    const parsed = JSON.parse(base64UrlDecode(encoded)) as Partial<SessionPayload>;
    if (typeof parsed.uid !== "string" || typeof parsed.exp !== "number") return null;
    if (parsed.exp * 1000 <= Date.now()) return null;
    return { uid: parsed.uid, exp: parsed.exp };
  } catch {
    return null;
  }
}
