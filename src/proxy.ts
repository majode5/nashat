import { NextResponse, type NextRequest } from "next/server";
import { getAuthProviderKind } from "@/config/env.server";
import { buildContentSecurityPolicy, createNonce } from "@/lib/security";
import { refreshSupabaseSession } from "@/lib/supabase/proxy";

/**
 * Next.js Proxy (formerly Middleware). It (1) sets a per-request
 * Content-Security-Policy with a fresh nonce — Next.js reads it from the
 * request headers and adds the nonce to its scripts — and (2) keeps the
 * Supabase Auth session fresh. Authorization is enforced in pages, Server
 * Actions and the data access layer — never here.
 */
export async function proxy(request: NextRequest) {
  const nonce = createNonce();
  const forwardedProto =
    request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "");
  const csp = buildContentSecurityPolicy({
    nonce,
    isDev: process.env.NODE_ENV === "development",
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
    upgradeInsecureRequests: forwardedProto === "https",
  });
  request.headers.set("x-nonce", nonce);
  request.headers.set("content-security-policy", csp);

  const response =
    getAuthProviderKind() === "supabase"
      ? await refreshSupabaseSession(request)
      : NextResponse.next({ request: { headers: request.headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Everything except static assets and images; prefetches need no new nonce.
      source:
        "/((?!_next/static|_next/image|favicon.ico|brand/|demo/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
