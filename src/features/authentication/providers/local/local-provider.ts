import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { withScope } from "@/lib/db";
import type { AuthProvider, AuthSession } from "../types";
import { burnPasswordHashTime, hashPassword, verifyPassword } from "./password-hash";
import { createSignedToken, readSignedToken } from "./signed-token";

/**
 * LOCAL authentication provider — development and throwaway previews only.
 *
 * Emulates what Supabase Auth does, against the application database:
 * credentials live in `auth.users` (scrypt hashes), the session is an
 * HMAC-signed httpOnly cookie, and e-mails (password-reset links) are printed
 * to the server console. Sign-up needs no e-mail confirmation.
 * See docs/ARCHITECTURE.md (ADR-12).
 */
export const LOCAL_SESSION_COOKIE = "nashat_session";
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
const RESET_LINK_TTL_SECONDS = 60 * 60;

interface SessionPayload {
  sub: string;
  iat: number;
  exp: number;
  /** Unix seconds of the reset link that created this session. */
  rec?: number;
}

interface RecoveryPayload {
  sub: string;
  exp: number;
  /** Fingerprint of the password hash at issue time: the link dies once the password changes. */
  fp: string;
}

interface CredentialsRow {
  id: string;
  email: string;
  encrypted_password: string | null;
}

export interface LocalAuthProviderOptions {
  /** HMAC secret (AUTH_SECRET). */
  secret: string;
  /** Sets the `Secure` cookie attribute (production). */
  secureCookies: boolean;
  /** Where "sent" e-mails go. */
  deliverEmail?: (message: { to: string; subject: string; link: string }) => void;
}

const nowSeconds = () => Math.floor(Date.now() / 1000);
const fingerprint = (hash: string | null) =>
  createHash("sha256")
    .update(hash ?? "")
    .digest("base64url")
    .slice(0, 16);

function defaultDeliverEmail({ to, subject, link }: { to: string; subject: string; link: string }) {
  console.info(`\n[local-auth] ✉  ${subject} → ${to}\n[local-auth]    ${link}\n`);
}

export function createLocalAuthProvider(options: LocalAuthProviderOptions): AuthProvider {
  const { secret, secureCookies } = options;
  const deliverEmail = options.deliverEmail ?? defaultDeliverEmail;

  const system = <T>(fn: Parameters<typeof withScope<T>>[1]) => withScope<T>({ kind: "system" }, fn);

  async function findByEmail(email: string): Promise<CredentialsRow | null> {
    const rows = await system((tx) =>
      tx.query<CredentialsRow>(
        "select id, email, encrypted_password from auth.users where lower(email) = lower($1)",
        [email],
      ),
    );
    return rows[0] ?? null;
  }

  async function findById(userId: string): Promise<CredentialsRow | null> {
    const rows = await system((tx) =>
      tx.query<CredentialsRow>("select id, email, encrypted_password from auth.users where id = $1", [
        userId,
      ]),
    );
    return rows[0] ?? null;
  }

  async function startSession(userId: string, recoveredAt?: number): Promise<void> {
    const iat = nowSeconds();
    const payload: SessionPayload = { sub: userId, iat, exp: iat + SESSION_TTL_SECONDS };
    if (recoveredAt !== undefined) payload.rec = recoveredAt;
    const cookieStore = await cookies();
    cookieStore.set(LOCAL_SESSION_COOKIE, createSignedToken(payload, secret, "session"), {
      httpOnly: true,
      sameSite: "lax",
      secure: secureCookies,
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
    });
  }

  return {
    kind: "local",
    printsEmails: true,

    async getSession(): Promise<AuthSession | null> {
      const cookieStore = await cookies();
      const payload = readSignedToken<SessionPayload>(
        cookieStore.get(LOCAL_SESSION_COOKIE)?.value,
        secret,
        "session",
      );
      if (!payload || typeof payload.sub !== "string") return null;
      return payload.rec === undefined
        ? { userId: payload.sub }
        : { userId: payload.sub, recoveredAt: payload.rec };
    },

    async signUp({ email, password, metadata }) {
      const passwordHash = await hashPassword(password);
      // The on_auth_user_created trigger provisions public.users + the role profile.
      const rows = await system((tx) =>
        tx.query<{ id: string }>(
          `insert into auth.users (email, encrypted_password, email_confirmed_at, raw_user_meta_data)
           values (lower($1), $2, now(), $3::jsonb)
           on conflict ((lower(email))) do nothing
           returning id`,
          [email, passwordHash, JSON.stringify(metadata)],
        ),
      );
      const userId = rows[0]?.id;
      if (!userId) return { kind: "email_taken" };
      await startSession(userId);
      return { kind: "signed_in", userId };
    },

    async signIn({ email, password }) {
      const account = await findByEmail(email);
      if (!account) {
        await burnPasswordHashTime(password);
        return { kind: "invalid_credentials" };
      }
      if (!(await verifyPassword(password, account.encrypted_password)))
        return { kind: "invalid_credentials" };
      await system((tx) =>
        tx.query("update auth.users set last_sign_in_at = now() where id = $1", [account.id]),
      );
      await startSession(account.id);
      return { kind: "signed_in", userId: account.id };
    },

    async signOut() {
      const cookieStore = await cookies();
      cookieStore.delete(LOCAL_SESSION_COOKIE);
    },

    async sendPasswordReset({ email, redirectTo }) {
      const account = await findByEmail(email);
      if (!account) return;
      const token = createSignedToken(
        {
          sub: account.id,
          exp: nowSeconds() + RESET_LINK_TTL_SECONDS,
          fp: fingerprint(account.encrypted_password),
        },
        secret,
        "recovery",
      );
      const link = new URL(redirectTo);
      link.searchParams.set("token_hash", token);
      link.searchParams.set("type", "recovery");
      deliverEmail({
        to: account.email,
        subject: "Password reset / استعادة كلمة المرور",
        link: link.toString(),
      });
    },

    async updatePassword({ userId, password }) {
      const account = await findById(userId);
      if (!account) return { kind: "weak_password" };
      if (await verifyPassword(password, account.encrypted_password)) return { kind: "same_password" };
      const passwordHash = await hashPassword(password);
      await system((tx) =>
        tx.query("update auth.users set encrypted_password = $2, updated_at = now() where id = $1", [
          userId,
          passwordHash,
        ]),
      );
      // A fresh, ordinary session: the recovery window (if any) ends here.
      await startSession(userId);
      return { kind: "updated" };
    },

    async verifyPassword({ userId, password }) {
      const account = await findById(userId);
      if (!account) {
        await burnPasswordHashTime(password);
        return false;
      }
      return verifyPassword(password, account.encrypted_password);
    },

    async completeCallback({ tokenHash, type }) {
      if (type !== "recovery") return { ok: false };
      const payload = readSignedToken<RecoveryPayload>(tokenHash, secret, "recovery");
      if (!payload) return { ok: false };
      const account = await findById(payload.sub);
      if (!account || fingerprint(account.encrypted_password) !== payload.fp) return { ok: false };
      await startSession(account.id, nowSeconds());
      return { ok: true };
    },
  };
}
