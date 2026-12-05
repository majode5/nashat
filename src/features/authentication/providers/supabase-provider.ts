import "server-only";
import { createClient, type AuthError, type EmailOtpType } from "@supabase/supabase-js";
import { requireSupabasePublicEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AuthProvider, AuthSession } from "./types";

/**
 * Supabase Auth provider (production).
 *
 * The session lives in Supabase's cookies (managed by @supabase/ssr and
 * refreshed by src/proxy.ts). Identity is established with `getClaims()`,
 * which verifies the JWT signature — never with `getSession()`.
 * E-mails (confirmation, password reset) are sent by Supabase using the
 * templates configured in the dashboard (docs/DEPLOYMENT.md).
 */
const EMAIL_OTP_TYPES: readonly EmailOtpType[] = [
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
];

function isEmailOtpType(value: string | undefined): value is EmailOtpType {
  return EMAIL_OTP_TYPES.includes(value as EmailOtpType);
}

function errorCode(error: AuthError | null): string | undefined {
  return error?.code ?? undefined;
}

function recoveredAtFrom(amr: unknown): number | undefined {
  if (!Array.isArray(amr)) return undefined;
  const timestamps = amr
    .filter(
      (entry): entry is { method: string; timestamp: number } => typeof entry === "object" && entry !== null,
    )
    .filter((entry) => entry.method === "recovery" && typeof entry.timestamp === "number")
    .map((entry) => entry.timestamp);
  return timestamps.length > 0 ? Math.max(...timestamps) : undefined;
}

export function createSupabaseAuthProvider(): AuthProvider {
  return {
    kind: "supabase",
    printsEmails: false,

    async getSession(): Promise<AuthSession | null> {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.getClaims();
      const sub = data?.claims.sub;
      if (error || typeof sub !== "string") return null;
      const recoveredAt = recoveredAtFrom(data?.claims.amr);
      return recoveredAt === undefined ? { userId: sub } : { userId: sub, recoveredAt };
    },

    async signUp({ email, password, metadata, redirectTo }) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { ...metadata }, emailRedirectTo: redirectTo },
      });
      if (error) {
        const code = errorCode(error);
        if (code === "user_already_exists" || code === "email_exists") return { kind: "email_taken" };
        throw error;
      }
      if (data.session && data.user) return { kind: "signed_in", userId: data.user.id };
      // With e-mail confirmation on, Supabase answers the same way for new and
      // already-registered addresses (no account enumeration).
      return { kind: "confirmation_required" };
    },

    async signIn({ email, password }) {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        const code = errorCode(error);
        if (code === "email_not_confirmed") return { kind: "email_not_confirmed" };
        if (code === "invalid_credentials" || error.status === 400) return { kind: "invalid_credentials" };
        throw error;
      }
      return { kind: "signed_in", userId: data.user.id };
    },

    async signOut() {
      const supabase = await createSupabaseServerClient();
      await supabase.auth.signOut({ scope: "local" });
    },

    async sendPasswordReset({ email, redirectTo }) {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      // Unknown addresses are not an error in Supabase; anything else is.
      if (error && error.status !== 429) throw error;
    },

    async updatePassword({ password }) {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (!error) return { kind: "updated" };
      const code = errorCode(error);
      if (code === "same_password") return { kind: "same_password" };
      if (code === "weak_password") return { kind: "weak_password" };
      throw error;
    },

    async verifyPassword({ userId, email, password }) {
      // A throwaway client, so checking the password never touches the
      // visitor's session cookies.
      const { url, anonKey } = requireSupabasePublicEnv();
      const client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error || data.user?.id !== userId) return false;
      await client.auth.signOut({ scope: "local" });
      return true;
    },

    async completeCallback({ code, tokenHash, type }) {
      const supabase = await createSupabaseServerClient();
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        return { ok: !error };
      }
      if (tokenHash && isEmailOtpType(type)) {
        const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
        return { ok: !error };
      }
      return { ok: false };
    },
  };
}
