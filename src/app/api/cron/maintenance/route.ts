import { timingSafeEqual } from "node:crypto";
import { getServerEnv } from "@/config/env.server";
import { withScope } from "@/lib/db";

/**
 * Scheduled maintenance (run daily, e.g. Vercel Cron or any scheduler):
 * moves ended courses to completed/expired, returns listed courses that no
 * longer meet the publication requirements to draft, ends finished trials,
 * and sends due reminders (trial ending, unanswered messages).
 *
 * Protected by CRON_SECRET: `Authorization: Bearer <CRON_SECRET>`.
 */
export const dynamic = "force-dynamic";

function authorized(request: Request, secret: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(header);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

async function run(request: Request): Promise<Response> {
  const secret = getServerEnv().CRON_SECRET;
  if (!secret) return Response.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
  if (!authorized(request, secret)) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const [row] = await withScope({ kind: "system" }, (tx) =>
    tx.query<{ result: Record<string, number> }>("select public.run_maintenance() as result"),
  );
  // Reminders run after maintenance (e.g. trials it just ended get no "ending soon").
  const [jobs] = await withScope({ kind: "system" }, (tx) =>
    tx.query<{ result: Record<string, number> }>("select public.run_notification_jobs() as result"),
  );
  return Response.json(
    { ok: true, ...row?.result, ...jobs?.result },
    { headers: { "Cache-Control": "no-store" } },
  );
}

// Vercel Cron sends GET; other schedulers may POST.
export const GET = run;
export const POST = run;
