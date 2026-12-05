import "server-only";
import { headers } from "next/headers";
import { getPublicEnv } from "@/config/env";
import { getServerEnv } from "@/config/env.server";
import { getMessages } from "@/i18n";
import { shouldShowDemoData } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { consumeRateLimits, getClientIp, type RateLimitRule } from "@/lib/rate-limit";
import { isRecoveryActive } from "../domain/recovery";
import { getAuthProvider, type AuthCallbackParams, type PasswordUpdateResult } from "../providers";
import type { SignInInput, SignUpInput } from "../validators/auth";
import { getSession, isUsableAccount, loadAccount, requireUser } from "./session.service";

/**
 * Authentication use cases. Every entry point is rate limited before the
 * provider is called, and errors carry safe Arabic messages for the forms.
 */
const t = getMessages().auth.errors;
const MINUTE = 60;
const HOUR = 60 * MINUTE;

export const AUTH_RATE_LIMITS = {
  signInPerIp: { name: "sign-in:ip", limit: 30, windowSeconds: 10 * MINUTE },
  signInPerEmail: { name: "sign-in:email", limit: 10, windowSeconds: 10 * MINUTE },
  signUpPerIp: { name: "sign-up:ip", limit: 10, windowSeconds: HOUR },
  resetPerEmail: { name: "reset:email", limit: 3, windowSeconds: HOUR },
  resetPerIp: { name: "reset:ip", limit: 10, windowSeconds: HOUR },
  passwordChangePerUser: { name: "password-change:user", limit: 5, windowSeconds: 15 * MINUTE },
} as const satisfies Record<string, RateLimitRule>;

async function enforceRateLimits(checks: { rule: RateLimitRule; key: string }[]): Promise<void> {
  if (!(await consumeRateLimits(checks))) {
    throw new AppError("RATE_LIMITED", "Too many attempts", { userMessage: t.rateLimited });
  }
}

function fieldError(code: "VALIDATION_FAILED" | "CONFLICT", field: string, userMessage: string): AppError {
  return new AppError(code, `Invalid ${field}`, {
    userMessage,
    details: { fieldErrors: { [field]: userMessage } },
  });
}

/**
 * Absolute URL for e-mail links. Production always uses NEXT_PUBLIC_SITE_URL
 * (a forged Host header must never shape a password-reset link). In
 * development the request's own origin is used, because `next dev` moves to
 * another port when 3000 is busy.
 */
async function siteUrl(path: string): Promise<string> {
  if (getServerEnv().NODE_ENV !== "production") {
    const requestHeaders = await headers();
    const host = requestHeaders.get("host");
    if (host && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host))
      return new URL(path, `http://${host}`).toString();
  }
  return new URL(path, getPublicEnv().NEXT_PUBLIC_SITE_URL).toString();
}

export type SignUpOutcome = "signed_in" | "confirmation_required";

export async function signUp(input: SignUpInput): Promise<SignUpOutcome> {
  await enforceRateLimits([{ rule: AUTH_RATE_LIMITS.signUpPerIp, key: await getClientIp() }]);

  const result = await getAuthProvider().signUp({
    email: input.email,
    password: input.password,
    redirectTo: await siteUrl("/auth/callback?next=/account"),
    metadata: {
      full_name: input.fullName,
      role: input.role,
      ...(input.phone ? { phone: input.phone } : {}),
      ...(input.city ? { location_slug: input.city } : {}),
      ...(input.role === "instructor"
        ? {
            instructor_kind: input.instructorKind,
            ...(input.displayName ? { display_name: input.displayName } : {}),
          }
        : {}),
    },
  });

  if (result.kind === "email_taken") throw fieldError("CONFLICT", "email", t.emailTaken);
  return result.kind;
}

export async function signIn(input: SignInInput): Promise<void> {
  await enforceRateLimits([
    { rule: AUTH_RATE_LIMITS.signInPerIp, key: await getClientIp() },
    { rule: AUTH_RATE_LIMITS.signInPerEmail, key: input.email },
  ]);

  const provider = getAuthProvider();
  const result = await provider.signIn(input);
  if (result.kind === "invalid_credentials") {
    throw new AppError("UNAUTHENTICATED", "Invalid credentials", { userMessage: t.invalidCredentials });
  }
  if (result.kind === "email_not_confirmed") {
    throw new AppError("UNAUTHENTICATED", "E-mail not confirmed", { userMessage: t.emailNotConfirmed });
  }

  // The login is valid; the application account must be usable too.
  const account = await loadAccount(result.userId);
  if (!isUsableAccount(account)) {
    await provider.signOut();
    const suspended = account !== null && (account.status === "suspended" || account.deleted);
    throw new AppError("FORBIDDEN", "Account not usable", {
      userMessage: suspended ? t.accountSuspended : t.accountNotReady,
    });
  }
}

export async function signOut(): Promise<void> {
  await getAuthProvider().signOut();
}

/** Sends a reset link if the address is registered. Never reveals whether it is. */
export async function requestPasswordReset(email: string): Promise<void> {
  await enforceRateLimits([
    { rule: AUTH_RATE_LIMITS.resetPerIp, key: await getClientIp() },
    { rule: AUTH_RATE_LIMITS.resetPerEmail, key: email },
  ]);
  await getAuthProvider().sendPasswordReset({
    email,
    redirectTo: await siteUrl("/auth/callback?next=/reset-password"),
  });
}

/** Whether this request carries a fresh recovery session (opened from a reset link). */
export async function hasActiveRecoverySession(): Promise<boolean> {
  const session = await getSession();
  return isRecoveryActive(session?.recoveredAt, Math.floor(Date.now() / 1000));
}

function assertPasswordUpdated(result: PasswordUpdateResult): void {
  if (result.kind === "same_password") throw fieldError("VALIDATION_FAILED", "password", t.samePassword);
  if (result.kind === "weak_password") throw fieldError("VALIDATION_FAILED", "password", t.passwordWeak);
}

/** Sets a new password from a reset link (no current password needed, recovery window only). */
export async function completePasswordReset(password: string): Promise<void> {
  const session = await getSession();
  if (!session || !isRecoveryActive(session.recoveredAt, Math.floor(Date.now() / 1000))) {
    throw new AppError("UNAUTHENTICATED", "No recovery session", {
      userMessage: getMessages().auth.linkInvalid,
    });
  }
  assertPasswordUpdated(await getAuthProvider().updatePassword({ userId: session.userId, password }));
}

/** Changes the password of the signed-in user after re-checking the current one. */
export async function changePassword(input: { currentPassword: string; password: string }): Promise<void> {
  const user = await requireUser({ next: "/account/security" });
  await enforceRateLimits([{ rule: AUTH_RATE_LIMITS.passwordChangePerUser, key: user.id }]);

  const provider = getAuthProvider();
  const valid =
    user.email !== null &&
    (await provider.verifyPassword({ userId: user.id, email: user.email, password: input.currentPassword }));
  if (!valid) throw fieldError("VALIDATION_FAILED", "currentPassword", t.wrongCurrentPassword);

  assertPasswordUpdated(await provider.updatePassword({ userId: user.id, password: input.password }));
}

/** Completes a link from an e-mail (sign-up confirmation or password reset). */
export async function completeAuthCallback(params: AuthCallbackParams): Promise<boolean> {
  const { ok } = await getAuthProvider().completeCallback(params);
  return ok;
}

/** Whether "sent" e-mails go to the server console (local development provider). */
export function emailsArePrinted(): boolean {
  return getAuthProvider().printsEmails;
}

/**
 * Whether the demo accounts (password "demo-1234") can sign in: only with the
 * local provider (their scrypt hashes live in the demo seed) and while demo
 * data is shown.
 */
export function demoLoginAvailable(): boolean {
  return getAuthProvider().kind === "local" && shouldShowDemoData();
}
