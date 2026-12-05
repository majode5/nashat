import { NextResponse, type NextRequest } from "next/server";
import { completeAuthCallback } from "@/features/authentication/server";
import { safeRedirectPath } from "@/features/authentication";

/**
 * Landing URL of e-mail links (sign-up confirmation, password reset).
 * Supabase sends either `?code=` (PKCE) or `?token_hash=&type=`; the local
 * development provider sends `?token_hash=&type=recovery`. After the session
 * is established the visitor continues to `next` (same-site paths only).
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeRedirectPath(params.get("next"), "/account");

  const ok = await completeAuthCallback({
    code: params.get("code") ?? undefined,
    tokenHash: params.get("token_hash") ?? undefined,
    type: params.get("type") ?? undefined,
  });

  const target = ok ? next : next === "/reset-password" ? "/forgot-password?error=link" : "/login?error=link";
  const response = NextResponse.redirect(new URL(target, request.nextUrl.origin));
  // The URL carried a one-time secret: keep it out of caches and referrers.
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
