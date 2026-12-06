/**
 * Privilege audit: which database functions the API roles may call, and the
 * privileges RLS cannot guard. A new function that anon or authenticated can
 * execute fails this test until it is reviewed and added to an allowlist.
 * Requires TEST_DATABASE_URL (run with `npm run test:db`).
 */
import type { Client } from "pg";
import { TEST_DATABASE_URL, connect, expectDbError, inRollbackTransaction } from "./db-test-utils";

/** Callable without signing in. Each one either is read-only, scopes itself to auth.uid() or checks the role. */
const ANON_EXECUTABLE = [
  // Admin actions: assert_admin() raises admin_required first.
  "admin_moderate_message",
  "admin_moderate_review",
  "admin_set_conversation_lock",
  // Read-only helpers used by RLS policies and public pages.
  "booking_can_review",
  "course_booking_options",
  "current_user_role",
  "is_admin",
  "is_localized_text",
  "is_privileged",
  "normalize_arabic",
  "owns_course",
  "today_il",
  // Public view counter (rate-limited per visitor by the app).
  "record_course_view",
  // Scoped to auth.uid(): no rows match for a visitor, or it raises not_authenticated / parents_only.
  "mark_conversation_read",
  "mark_notifications_read",
  "reply_to_review",
  "report_review",
  "send_message",
  "start_conversation",
  "submit_review",
  // Trigger functions: PostgreSQL refuses to call them outside a trigger.
  "bookings_set_instructor",
  "courses_guard_columns",
  "courses_sync_seat_status",
  "instructor_profiles_guard_columns",
  "prevent_mutation",
  "set_updated_at",
  "users_guard_privileged_columns",
].sort();

/** Callable by any signed-in user (beyond the anon list). Each checks the caller's role or ownership inside. */
const AUTHENTICATED_ONLY_EXECUTABLE = [
  "admin_complete_refund_manually",
  "admin_moderate_course",
  "admin_record_instructor_payment",
  "admin_record_payout",
  "admin_retry_refund",
  "admin_save_category",
  "admin_save_location",
  "admin_save_region",
  "admin_set_account_status",
  "admin_set_instructor_status",
  "admin_update_addon",
  "admin_update_plan",
  "admin_update_setting",
  "attach_payment_reference",
  "cancel_booking",
  "change_subscription_plan",
  "confirm_booking",
  "course_publication_issues",
  "create_booking",
  "duplicate_course",
  "instructor_has_booking_addon",
  "instructor_has_listing_access",
  "record_offline_payment",
  "reject_booking",
  "set_booking_addon",
  "set_subscription_cancellation",
  "start_instructor_trial",
  "start_online_payment",
  "submit_course",
].sort();

/** Server-only (service role): money movement, jobs and internals. */
const SYSTEM_ONLY_SAMPLE = [
  "apply_payment_result",
  "complete_refund",
  "consume_rate_limit",
  "earn_booking_commission",
  "open_refund",
  "run_maintenance",
  "run_notification_jobs",
  "write_audit_log",
];

const ZERO_UUID = "00000000-0000-4000-8000-000000000001";

describe.skipIf(!TEST_DATABASE_URL)("database privileges", () => {
  let client: Client;

  beforeAll(async () => {
    client = await connect();
  });
  afterAll(async () => {
    await client?.end();
  });

  async function executableBy(role: string): Promise<string[]> {
    const { rows } = await client.query<{ proname: string }>(
      `select distinct p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and has_function_privilege($1, p.oid, 'execute') order by 1`,
      [role],
    );
    return rows.map((r) => r.proname);
  }

  it("pins search_path on every SECURITY DEFINER function", async () => {
    const { rows } = await client.query<{ proname: string }>(
      `select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.prosecdef
          and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`,
    );
    expect(rows.map((r) => r.proname)).toEqual([]);
  });

  it("lets visitors execute only the reviewed functions", async () => {
    expect(await executableBy("anon")).toEqual(ANON_EXECUTABLE);
  });

  it("lets signed-in users execute only the reviewed functions", async () => {
    const anon = new Set(await executableBy("anon"));
    const extra = (await executableBy("authenticated")).filter((name) => !anon.has(name));
    expect(extra).toEqual(AUTHENTICATED_ONLY_EXECUTABLE);
  });

  it("keeps money movement and background jobs server-only", async () => {
    const authenticated = new Set(await executableBy("authenticated"));
    for (const name of SYSTEM_ONLY_SAMPLE) expect(authenticated.has(name), name).toBe(false);
  });

  it("refuses the visitor-callable functions that change data", async () => {
    await inRollbackTransaction(client, async () => {
      await client.query("set local role anon");
      const calls: [string, string][] = [
        [`select public.admin_moderate_message('${ZERO_UUID}', 'approve', 'x')`, "admin_required"],
        [`select public.admin_moderate_review('${ZERO_UUID}', 'hide', 'x')`, "admin_required"],
        [`select public.admin_set_conversation_lock('${ZERO_UUID}', true, 'x')`, "admin_required"],
        [`select public.mark_notifications_read(array['${ZERO_UUID}'::uuid])`, "not_authenticated"],
        [`select public.send_message('${ZERO_UUID}', 'x')`, "not_authenticated"],
        [`select public.start_conversation('${ZERO_UUID}', '${ZERO_UUID}', 'x')`, "parents_only"],
        [`select public.submit_review('${ZERO_UUID}', 5, 'x')`, "parents_only"],
        [`select public.set_updated_at()`, "trigger functions can only be called as triggers"],
      ];
      for (const [sql, message] of calls) {
        const error = await expectDbError(client, sql);
        expect(error.message, sql).toContain(message);
      }
    });
  });

  it("withholds privileges that row-level security cannot guard", async () => {
    const { rows } = await client.query<{ grantee: string; table_name: string; privilege_type: string }>(
      `select grantee, table_name, privilege_type from information_schema.role_table_grants
        where table_schema = 'public' and grantee in ('anon', 'authenticated')
          and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER')`,
    );
    expect(rows).toEqual([]);
  });

  it("makes the public read-model views read-only for API roles", async () => {
    const { rows } = await client.query<{ grantee: string; table_name: string; privilege_type: string }>(
      `select g.grantee, g.table_name, g.privilege_type from information_schema.role_table_grants g
         join information_schema.views v on v.table_schema = g.table_schema and v.table_name = g.table_name
        where g.table_schema = 'public' and g.grantee in ('anon', 'authenticated') and g.privilege_type <> 'SELECT'`,
    );
    expect(rows).toEqual([]);
  });
});
