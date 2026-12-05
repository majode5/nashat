/**
 * Embedded database for integration tests: the real migrations, reference
 * seed and demo seed, loaded into an in-memory PGlite instance. Needs no
 * external PostgreSQL, so these tests always run (`npm test`).
 */
import { createEmbeddedDriver } from "@/lib/db/embedded-driver";
import { runInScope } from "@/lib/db/scope";
import type { DatabaseDriver, DbExecutor, DbScope } from "@/lib/db/types";

let driverPromise: Promise<DatabaseDriver> | undefined;

export function getEmbeddedTestDatabase(): Promise<DatabaseDriver> {
  driverPromise ??= createEmbeddedDriver();
  return driverPromise;
}

export async function asPublic<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
  return runInScope(await getEmbeddedTestDatabase(), { kind: "public" }, fn);
}

export async function asScope<T>(scope: DbScope, fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
  return runInScope(await getEmbeddedTestDatabase(), scope, fn);
}

/** Demo ids follow pg_temp.demo_id(n) in database/seeds/demo/0001_demo_data.sql. */
export const demoId = (n: number) => `d0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
