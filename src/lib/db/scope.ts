import type { DatabaseDriver, DbExecutor, DbScope } from "./types";

/**
 * Switches the current transaction to the API role of `scope`. The settings
 * are transaction-local (`set_config(..., true)`), so pooled connections never
 * carry a previous request's identity.
 */
export async function applyScope(tx: DbExecutor, scope: DbScope): Promise<void> {
  if (scope.kind === "public") {
    await tx.query("select set_config('role', 'anon', true), set_config('request.jwt.claims', '', true)");
  } else if (scope.kind === "user") {
    const claims = JSON.stringify({ sub: scope.userId, role: "authenticated" });
    await tx.query(
      "select set_config('role', 'authenticated', true), set_config('request.jwt.claims', $1, true)",
      [claims],
    );
  }
}

/** Runs `fn` in one transaction of `driver`, as `scope`. */
export function runInScope<T>(
  driver: DatabaseDriver,
  scope: DbScope,
  fn: (tx: DbExecutor) => Promise<T>,
): Promise<T> {
  return driver.transaction(async (tx) => {
    await applyScope(tx, scope);
    return fn(tx);
  });
}
