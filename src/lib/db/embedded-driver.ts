import "server-only";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import type { DatabaseDriver } from "./types";
import { typeParsers } from "./type-parsers";

export interface EmbeddedDatabaseOptions {
  /** Directory holding migrations/, seeds/ and local/ (defaults to ./database). */
  databaseDir?: string;
  /** Load the fictional demonstration data (database/seeds/demo). Default true. */
  withDemoData?: boolean;
}

const sqlFiles = (dir: string) =>
  readdirSync(dir)
    .filter((name) => /^\d.*\.sql$/.test(name))
    .sort()
    .map((name) => join(dir, name));

/**
 * Zero-configuration local database: PostgreSQL compiled to WebAssembly,
 * running in memory inside the Node.js process. It is built from the SAME
 * migrations and seeds as production, so constraints, RLS, triggers and views
 * behave identically. Data resets whenever the server restarts.
 *
 * Not for production: use DATABASE_URL there.
 */
export async function createEmbeddedDriver(options: EmbeddedDatabaseOptions = {}): Promise<DatabaseDriver> {
  const dir = options.databaseDir ?? join(process.cwd(), "database");
  const db = await PGlite.create({ parsers: typeParsers });

  const files = [
    join(dir, "local", "supabase-stub.sql"),
    ...sqlFiles(join(dir, "migrations")),
    ...sqlFiles(join(dir, "seeds")),
    ...(options.withDemoData === false ? [] : sqlFiles(join(dir, "seeds", "demo"))),
  ];
  for (const file of files) {
    try {
      await db.exec(readFileSync(file, "utf8"));
    } catch (error) {
      await db.close();
      throw new Error(`Embedded database bootstrap failed in ${file}: ${(error as Error).message}`);
    }
  }
  // Same job the production scheduler runs (/api/cron/maintenance): settles
  // demo courses whose dates have passed and trials that have ended, then
  // sends the due reminders (trial ending, unanswered messages).
  await db.query("select public.run_maintenance()");
  await db.query("select public.run_notification_jobs()");

  return {
    kind: "embedded",
    async transaction(fn) {
      return db.transaction(async (tx) =>
        fn({
          async query<Row extends object>(sql: string, params: readonly unknown[] = []) {
            const result = await tx.query<Row>(sql, params as unknown[]);
            return result.rows;
          },
        }),
      );
    },
    async close() {
      await db.close();
    },
  };
}
