import "server-only";
import { createClient } from "@supabase/supabase-js";
import { requireSupabasePublicEnv } from "@/config/env";
import { getServerEnv } from "@/config/env.server";

/**
 * Service-role Supabase client — BYPASSES row-level security.
 *
 * Allowed only for trusted system work that has no end-user session:
 * scheduled jobs, payment-provider webhooks and seed/maintenance scripts.
 * Never use it to serve a user request "because RLS is in the way"; add a
 * SECURITY DEFINER function with explicit authorization checks instead.
 */
export function createSupabaseAdminClient() {
  const { url } = requireSupabasePublicEnv();
  const serviceRoleKey = getServerEnv().SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured (see .env.example).");
  }
  return createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
