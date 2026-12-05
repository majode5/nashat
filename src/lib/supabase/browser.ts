"use client";

import { createBrowserClient } from "@supabase/ssr";
import { requireSupabasePublicEnv } from "@/config/env";

/**
 * Browser Supabase client (anon key + user session, subject to RLS).
 * Use sparingly: data access normally goes through server-side repositories.
 */
export function createSupabaseBrowserClient() {
  const { url, anonKey } = requireSupabasePublicEnv();
  return createBrowserClient(url, anonKey);
}
