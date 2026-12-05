import "server-only";
import pg from "pg";
import type { DatabaseDriver, DbExecutor } from "./types";
import { typeParsers } from "./type-parsers";

/** Driver for a real PostgreSQL server (Supabase in production). */
export function createPostgresDriver(connectionString: string): DatabaseDriver {
  const pool = new pg.Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    types: {
      getTypeParser: ((oid: number, format?: "text" | "binary") => {
        const parser = typeParsers[oid];
        if (parser && format !== "binary") return parser;
        return pg.types.getTypeParser(oid, format as "text");
      }) as typeof pg.types.getTypeParser,
    },
  });

  return {
    kind: "postgres",
    async transaction(fn) {
      const client = await pool.connect();
      const tx: DbExecutor = {
        async query(sql, params = []) {
          const result = await client.query(sql, params as unknown[]);
          return result.rows;
        },
      };
      try {
        await client.query("begin");
        const value = await fn(tx);
        await client.query("commit");
        return value;
      } catch (error) {
        await client.query("rollback").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    },
    async close() {
      await pool.end();
    },
  };
}
