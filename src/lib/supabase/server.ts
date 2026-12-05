import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { requireSupabasePublicEnv } from "@/config/env";

/**
 * Request-scoped Supabase client for Server Components, Server Actions and
 * Route Handlers. It acts AS THE SIGNED-IN USER, so every query is subject to
 * row-level security. This is the default client for repositories.
 */
export async function createSupabaseServerClient() {
  const { url, anonKey } = requireSupabasePublicEnv();
  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component, where cookies are read-only. The
          // session is refreshed by the proxy (added with authentication, Stage 3).
        }
      },
    },
  });
}
