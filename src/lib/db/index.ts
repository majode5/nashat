import "server-only";
import { getServerEnv } from "@/config/env.server";
import { createEmbeddedDriver } from "./embedded-driver";
import { createPostgresDriver } from "./postgres-driver";
import { runInScope } from "./scope";
import type { DatabaseDriver, DbExecutor, DbScope } from "./types";

export type { DatabaseDriver, DbExecutor, DbScope } from "./types";
export { SqlParams, escapeLike } from "./sql";

/**
 * Data access entry point (server-only).
 *
 * - With DATABASE_URL: connects to PostgreSQL / Supabase.
 * - Without it (local development): starts the embedded database built from
 *   the repository's migrations and seeds. Production refuses this unless
 *   ALLOW_EMBEDDED_DATABASE=true, so a forgotten variable can't silently serve
 *   a throwaway database.
 */
const globalCache = globalThis as typeof globalThis & {
  __nashatDatabase?: Promise<DatabaseDriver>;
};

function createDriver(): Promise<DatabaseDriver> {
  const env = getServerEnv();
  if (env.DATABASE_URL) return Promise.resolve(createPostgresDriver(env.DATABASE_URL));
  if (env.NODE_ENV === "production" && !env.ALLOW_EMBEDDED_DATABASE) {
    return Promise.reject(
      new Error(
        "DATABASE_URL is not set. Configure it (docs/DEPLOYMENT.md) or set ALLOW_EMBEDDED_DATABASE=true for a throwaway preview.",
      ),
    );
  }
  return createEmbeddedDriver();
}

export function getDatabase(): Promise<DatabaseDriver> {
  // Cached on globalThis so dev hot reloads reuse one pool / one embedded instance.
  globalCache.__nashatDatabase ??= createDriver().catch((error: unknown) => {
    globalCache.__nashatDatabase = undefined;
    throw error;
  });
  return globalCache.__nashatDatabase;
}

/** Whether the app runs on the embedded (in-memory) database. */
export function isEmbeddedDatabase(): boolean {
  return !getServerEnv().DATABASE_URL;
}

/**
 * Whether fictional demonstration rows appear in listings. Explicit
 * SHOW_DEMO_DATA wins; otherwise demo data shows on the embedded database and
 * outside production.
 */
export function shouldShowDemoData(): boolean {
  const env = getServerEnv();
  return env.SHOW_DEMO_DATA ?? (isEmbeddedDatabase() || env.NODE_ENV !== "production");
}

/** Runs `fn` in one transaction as the given scope (see ./scope.ts). */
export async function withScope<T>(scope: DbScope, fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
  return runInScope(await getDatabase(), scope, fn);
}

/** Shorthand for anonymous marketplace queries. */
export function withPublicScope<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
  return withScope({ kind: "public" }, fn);
}
