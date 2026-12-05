import { NextResponse, type NextRequest } from "next/server";
import { getAuthProviderKind } from "@/config/env.server";
import { refreshSupabaseSession } from "@/lib/supabase/proxy";

/**
 * Next.js Proxy (formerly Middleware). Its only job is keeping the Supabase
 * Auth session fresh. Authorization is enforced in pages, Server Actions and
 * the data access layer — never only here.
 */
export async function proxy(request: NextRequest) {
  if (getAuthProviderKind() !== "supabase") return NextResponse.next();
  return refreshSupabaseSession(request);
}

export const config = {
  matcher: [
    // Everything except static assets and images.
    "/((?!_next/static|_next/image|favicon.ico|brand/|demo/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml)$).*)",
  ],
};
