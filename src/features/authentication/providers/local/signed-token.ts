import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Compact HMAC-SHA256 signed tokens (`v1.<payload>.<signature>`, base64url)
 * for the LOCAL provider's session cookie and password-reset links. Each
 * purpose signs with its own derived key, so a reset token can never be
 * replayed as a session cookie (or the other way round).
 */
export type TokenPurpose = "session" | "recovery";

function keyFor(secret: string, purpose: TokenPurpose): Buffer {
  return createHmac("sha256", secret).update(`nashat:${purpose}`).digest();
}

function sign(data: string, secret: string, purpose: TokenPurpose): string {
  return createHmac("sha256", keyFor(secret, purpose)).update(data).digest("base64url");
}

export function createSignedToken(payload: object, secret: string, purpose: TokenPurpose): string {
  const data = `v1.${Buffer.from(JSON.stringify(payload)).toString("base64url")}`;
  return `${data}.${sign(data, secret, purpose)}`;
}

/** Returns the payload of a valid token, or null (bad format, signature or expiry). */
export function readSignedToken<T extends { exp: number }>(
  token: string | undefined,
  secret: string,
  purpose: TokenPurpose,
  nowSeconds = Math.floor(Date.now() / 1000),
): T | null {
  if (!token || token.length > 4096) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return null;
  const data = `${parts[0]}.${parts[1]}`;
  const expected = Buffer.from(sign(data, secret, purpose));
  const actual = Buffer.from(parts[2] ?? "");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1] ?? "", "base64url").toString("utf8")) as T;
    if (typeof payload !== "object" || payload === null || typeof payload.exp !== "number") return null;
    return payload.exp > nowSeconds ? payload : null;
  } catch {
    return null;
  }
}
