/**
 * Database access contracts. Repositories depend on `DbExecutor` only, so the
 * same SQL runs against PostgreSQL/Supabase in production and against the
 * embedded PGlite database in local development and tests.
 */

/** Executes parameterized SQL ($1, $2, …) and returns plain row objects. */
export interface DbExecutor {
  query<Row extends object = Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<Row[]>;
}

export type DatabaseDriverKind = "postgres" | "embedded";

export interface DatabaseDriver {
  readonly kind: DatabaseDriverKind;
  /** Runs `fn` in a single transaction (committed on success, rolled back on error). */
  transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/**
 * Who a query runs as. Every scope except `system` switches to a PostgreSQL
 * API role, so row-level security applies exactly as it would through the
 * Supabase Data API.
 *
 * - `public`: a visitor who is not signed in (role `anon`).
 * - `user`: a signed-in account (role `authenticated`, `auth.uid()` = userId).
 * - `system`: trusted background jobs only (expiry, reminders). Bypasses RLS —
 *   never use it to serve a request on behalf of a visitor.
 */
export type DbScope =
  | { readonly kind: "public" }
  | { readonly kind: "user"; readonly userId: string }
  | { readonly kind: "system" };
