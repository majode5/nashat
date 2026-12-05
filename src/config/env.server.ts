import "server-only";
import { z } from "zod";

/**
 * Server-only environment variables (secrets). Importing this module from a
 * client component fails the build thanks to `server-only`.
 */
const booleanFlag = z
  .enum(["true", "false", "1", "0"])
  .transform((value) => value === "true" || value === "1");

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
  /**
   * PostgreSQL connection string used by the server's data access layer
   * (Supabase: Project Settings → Database → Connection string). When unset in
   * development, an embedded in-memory database is used instead.
   */
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }).optional(),
  /** Allows the embedded database in production (throwaway previews only). */
  ALLOW_EMBEDDED_DATABASE: booleanFlag.optional(),
  /** Payment adapter key; only "simulated" exists until a real provider is selected. */
  PAYMENT_PROVIDER: z.enum(["simulated"]).default("simulated"),
  /** Shared secret for scheduled jobs (course expiry, trial reminders). */
  CRON_SECRET: z.string().min(16).optional(),
  /** Exposes /design-system. Defaults to enabled outside production. */
  ENABLE_DESIGN_SYSTEM_PAGE: booleanFlag.optional(),
  /** Whether fictional demonstration data is shown in listings. */
  SHOW_DEMO_DATA: booleanFlag.optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedServerEnv: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  if (!cachedServerEnv) {
    const parsed = serverEnvSchema.safeParse({
      NODE_ENV: process.env.NODE_ENV,
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || undefined,
      DATABASE_URL: process.env.DATABASE_URL || undefined,
      ALLOW_EMBEDDED_DATABASE: process.env.ALLOW_EMBEDDED_DATABASE || undefined,
      PAYMENT_PROVIDER: process.env.PAYMENT_PROVIDER || undefined,
      CRON_SECRET: process.env.CRON_SECRET || undefined,
      ENABLE_DESIGN_SYSTEM_PAGE: process.env.ENABLE_DESIGN_SYSTEM_PAGE || undefined,
      SHOW_DEMO_DATA: process.env.SHOW_DEMO_DATA || undefined,
    });
    if (!parsed.success) {
      throw new Error(`Invalid server environment variables:\n${z.prettifyError(parsed.error)}`);
    }
    cachedServerEnv = parsed.data;
  }
  return cachedServerEnv;
}

export function isDesignSystemPageEnabled(): boolean {
  const env = getServerEnv();
  return env.ENABLE_DESIGN_SYSTEM_PAGE ?? env.NODE_ENV !== "production";
}

/** Test helper: clears the memoized value. */
export function resetServerEnvCache(): void {
  cachedServerEnv = undefined;
}
