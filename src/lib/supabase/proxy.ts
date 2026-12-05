import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { requireSupabasePublicEnv } from "@/config/env";

/**
 * Refreshes the Supabase Auth session cookies on each request (called from
 * src/proxy.ts). Server Components can't write cookies, so an expired access
 * token is renewed here before rendering. This is NOT an authorization check:
 * pages and actions verify the user themselves (features/authentication).
 */
export async function refreshSupabaseSession(request: NextRequest): Promise<NextResponse> {
  const { url, anonKey } = requireSupabasePublicEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
      },
    },
  });

  // Verifies the JWT and refreshes it when expired. Do not add code between
  // client creation and this call (see Supabase SSR docs).
  await supabase.auth.getClaims();
  return response;
}
