import { withPublicScope } from "@/lib/db";

/**
 * Health check for uptime monitoring and deployment checks: 200 when the app
 * can query its database, 503 otherwise. Reveals nothing else (no versions,
 * no configuration, no error details).
 */
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };
  try {
    await withPublicScope((tx) => tx.query("select 1"));
    return Response.json({ status: "ok" }, { headers });
  } catch (error) {
    console.error("[health] database check failed", error);
    return Response.json({ status: "unavailable" }, { status: 503, headers });
  }
}
