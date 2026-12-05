import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { withScope } from "@/lib/db";

/**
 * Abuse protection for sensitive endpoints (sign-in, sign-up, password reset).
 *
 * Counters live in `public.rate_limit_hits` (fixed windows, see migration
 * 20261207000100). Keys are hashed before they reach the database, so no raw
 * e-mail or IP address is stored. The counter function is not exposed to the
 * public API roles; it runs in the trusted `system` scope.
 */
export interface RateLimitRule {
  /** Stable rule name, e.g. "sign-in:ip". */
  readonly name: string;
  readonly limit: number;
  readonly windowSeconds: number;
}

export function rateLimitBucket(rule: RateLimitRule, key: string): string {
  const digest = createHash("sha256").update(`${rule.name}\u0000${key.trim().toLowerCase()}`).digest("hex");
  return `${rule.name}:${digest.slice(0, 40)}`;
}

/** Records one attempt; resolves to `false` once the key exceeded the rule's limit. */
export async function consumeRateLimit(rule: RateLimitRule, key: string): Promise<boolean> {
  const bucket = rateLimitBucket(rule, key);
  const rows = await withScope({ kind: "system" }, (tx) =>
    tx.query<{ allowed: boolean }>("select public.consume_rate_limit($1, $2, $3) as allowed", [
      bucket,
      rule.limit,
      rule.windowSeconds,
    ]),
  );
  return rows[0]?.allowed === true;
}

/**
 * Records one attempt against every (rule, key) pair and reports whether all
 * of them are still within their limits. Every pair is counted, so an attacker
 * can't spread attempts to avoid one of the counters.
 */
export async function consumeRateLimits(
  checks: readonly { rule: RateLimitRule; key: string }[],
): Promise<boolean> {
  const results = await Promise.all(checks.map(({ rule, key }) => consumeRateLimit(rule, key)));
  return results.every(Boolean);
}

/**
 * Best-effort client IP for rate limiting. Behind Vercel/most proxies the
 * left-most `x-forwarded-for` entry is the client. Not used for anything
 * security-critical beyond throttling.
 */
export async function getClientIp(): Promise<string> {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || requestHeaders.get("x-real-ip")?.trim() || "unknown";
}
