import { z } from "zod";

/**
 * Public (browser-safe) environment variables.
 *
 * Only `NEXT_PUBLIC_*` variables may appear here; Next.js inlines them into the
 * client bundle. They are referenced literally (process.env.NEXT_PUBLIC_X) so
 * the bundler can substitute them. Validation is lazy: the app can boot (e.g.
 * the design-system page) before Supabase is configured, and fails with a clear
 * message at the first use of a missing variable.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20).optional(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

let cachedPublicEnv: PublicEnv | undefined;

export function getPublicEnv(): PublicEnv {
  if (!cachedPublicEnv) {
    const parsed = publicEnvSchema.safeParse({
      NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
    });
    if (!parsed.success) {
      throw new Error(`Invalid public environment variables:\n${z.prettifyError(parsed.error)}`);
    }
    cachedPublicEnv = parsed.data;
  }
  return cachedPublicEnv;
}

/** Returns Supabase public credentials or throws an actionable configuration error. */
export function requireSupabasePublicEnv(): { url: string; anonKey: string } {
  const env = getPublicEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    throw new Error(
      "Supabase is not configured: set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (see .env.example).",
    );
  }
  return { url: env.NEXT_PUBLIC_SUPABASE_URL, anonKey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY };
}

/** Test helper: clears the memoized value. */
export function resetPublicEnvCache(): void {
  cachedPublicEnv = undefined;
}
