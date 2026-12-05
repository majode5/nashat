import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { withScope } from "@/lib/db";
import { hasRole } from "../domain/roles";
import { loginHref } from "../domain/safe-redirect";
import { getAuthProvider, type AuthSession } from "../providers";
import { findAccountById, type AccountRecord } from "../repositories/account.repository";
import type { CurrentUser, UserRole } from "../types";

/**
 * Data access layer for the signed-in identity. Every page, Server Action and
 * Route Handler that needs the user calls these functions itself — layouts
 * and the proxy are never the only line of defence (see the Next.js
 * authentication guide).
 */

/**
 * The verified provider session of this request (memoized per request).
 * `connection()` marks the caller as request-time rendering: identity can
 * never be prerendered at build time.
 */
export const getSession = cache(async (): Promise<AuthSession | null> => {
  await connection();
  return getAuthProvider().getSession();
});

/** Loads the caller's account row, as the caller (RLS applies). */
export async function loadAccount(userId: string): Promise<AccountRecord | null> {
  return withScope({ kind: "user", userId }, (tx) => findAccountById(tx, userId));
}

export function isUsableAccount(
  account: AccountRecord | null,
): account is AccountRecord & { status: "active"; deleted: false } {
  return account !== null && account.status === "active" && !account.deleted;
}

function toCurrentUser(account: AccountRecord): CurrentUser {
  return {
    id: account.id,
    role: account.role,
    fullName: account.fullName,
    email: account.email,
    phone: account.phone,
    isDemo: account.isDemo,
  };
}

/**
 * The signed-in, active account — or null for visitors, suspended and deleted
 * accounts (memoized per request).
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getSession();
  if (!session) return null;
  const account = await loadAccount(session.userId);
  return isUsableAccount(account) ? toCurrentUser(account) : null;
});

export interface RequireUserOptions {
  /** Allowed roles (default: any signed-in account). */
  roles?: readonly UserRole[];
  /** Path to come back to after signing in. */
  next?: string;
}

/**
 * Returns the signed-in account or redirects: visitors to the login page,
 * accounts with another role to their account home. Works in pages and
 * Server Actions alike.
 */
export async function requireUser(options: RequireUserOptions = {}): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(loginHref(options.next));
  if (!hasRole(user.role, options.roles)) redirect("/account");
  return user;
}
