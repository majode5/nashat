import "server-only";
import { randomBytes } from "node:crypto";
import { getAuthProviderKind, getServerEnv } from "@/config/env.server";
import { AppError } from "@/lib/errors";
import { createLocalAuthProvider } from "./local/local-provider";
import { createSupabaseAuthProvider } from "./supabase-provider";
import type { AuthProvider, AuthProviderKind } from "./types";

export type * from "./types";

const globalCache = globalThis as typeof globalThis & {
  __nashatAuthProvider?: AuthProvider;
  __nashatDevAuthSecret?: string;
};

/** Which provider this deployment uses (AUTH_PROVIDER, else inferred from DATABASE_URL). */
export function resolveAuthProviderKind(): AuthProviderKind {
  return getAuthProviderKind();
}

function configurationError(message: string): AppError {
  return new AppError("CONFIGURATION_ERROR", message);
}

function createProvider(): AuthProvider {
  const env = getServerEnv();
  const kind = resolveAuthProviderKind();
  const production = env.NODE_ENV === "production";

  if (kind === "supabase") {
    if (!env.DATABASE_URL) {
      throw configurationError(
        "AUTH_PROVIDER=supabase needs DATABASE_URL pointing at the same Supabase project (accounts are created there).",
      );
    }
    return createSupabaseAuthProvider();
  }

  // Local provider: development, tests and throwaway previews on the embedded database.
  if (production && !(env.ALLOW_EMBEDDED_DATABASE && !env.DATABASE_URL)) {
    throw configurationError(
      "The local auth provider is for development only. Use AUTH_PROVIDER=supabase in production (docs/DEPLOYMENT.md).",
    );
  }
  if (production && !env.AUTH_SECRET) {
    throw configurationError(
      "AUTH_SECRET (min 32 characters) is required for the local auth provider in production.",
    );
  }
  // Development without AUTH_SECRET: a random per-process secret (sessions end on restart,
  // which matches the in-memory database's lifetime anyway).
  const secret =
    env.AUTH_SECRET ?? (globalCache.__nashatDevAuthSecret ??= randomBytes(32).toString("base64url"));
  return createLocalAuthProvider({ secret, secureCookies: production });
}

/** The configured authentication provider (one instance per server process). */
export function getAuthProvider(): AuthProvider {
  globalCache.__nashatAuthProvider ??= createProvider();
  return globalCache.__nashatAuthProvider;
}

/** Test helper. */
export function resetAuthProviderCache(): void {
  globalCache.__nashatAuthProvider = undefined;
}
