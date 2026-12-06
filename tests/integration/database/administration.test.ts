/**
 * Stage 6 database rules: every admin_* function refuses non-administrators,
 * validates its transition, and writes an audit entry with before/after.
 * Requires TEST_DATABASE_URL (run with `npm run test:db`).
 */
import type { Client } from "pg";
import {
  TEST_DATABASE_URL,
  actAs,
  actAsSystem,
  connect,
  createCompleteCourse,
  createUser,
  expectDbError,
  inRollbackTransaction,
} from "./db-test-utils";

async function trial(client: Client, instructorId: string, plan = "standard"): Promise<void> {
  await client.query(
    `insert into public.instructor_subscriptions (instructor_id, plan_id, status, trial_starts_at, trial_ends_at)
     select $1, id, 'trialing', now() - interval '1 day', now() + interval '6 months'
       from public.subscription_plans where code = $2`,
    [instructorId, plan],
  );
}

async function pendingCourse(client: Client, instructorId: string): Promise<string> {
  const courseId = await createCompleteCourse(client, instructorId, { status: "pending_approval" });
  await client.query(
    "insert into public.course_schedules (course_id, day_of_week, start_time, end_time) values ($1, 1, '16:00', '17:00')",
    [courseId],
  );
  return courseId;
}

async function lastAudit(client: Client, action: string) {
  const { rows } = await client.query<{
    actor_id: string;
    before_data: unknown;
    after_data: unknown;
    metadata: unknown;
  }>(
    "select actor_id, before_data, after_data, metadata from public.audit_logs where action = $1 order by id desc limit 1",
    [action],
  );
  return rows[0];
}

describe.skipIf(!TEST_DATABASE_URL)("administration (PostgreSQL)", () => {
  let client: Client;
  beforeAll(async () => {
    client = await connect();
  });
  afterAll(async () => {
    await client.end();
  });

  it("refuses every admin function to non-administrators", async () => {
    await inRollbackTransaction(client, async () => {
      const instructor = await createUser(client, "instructor");
      await actAs(client, "authenticated", instructor);
      for (const sql of [
        "select public.admin_set_instructor_status($1, 'approved', null)",
        "select public.admin_set_account_status($1, 'suspended', 'x')",
        "select public.admin_record_payout($1, 'ref')",
      ]) {
        const error = await expectDbError(client, sql, [instructor]);
        expect(error.code).toBe("42501");
      }
      const setting = await expectDbError(
        client,
        "select public.admin_update_setting('billing.commission_rate_bps', '0'::jsonb)",
      );
      expect(setting.code).toBe("42501");
      await actAs(client, "anon");
      const anon = await expectDbError(client, "select public.admin_moderate_course($1, 'approve')", [
        instructor,
      ]);
      expect(anon.code).toBe("42501");
    });
  });

  it("approves, rejects, suspends and reinstates instructors with a reason and an audit trail", async () => {
    await inRollbackTransaction(client, async () => {
      const admin = await createUser(client, "admin");
      const instructor = await createUser(client, "instructor");
      await client.query("update public.instructor_profiles set status = 'pending' where user_id = $1", [
        instructor,
      ]);

      await actAs(client, "authenticated", admin);
      const noReason = await expectDbError(
        client,
        "select public.admin_set_instructor_status($1, 'rejected', '  ')",
        [instructor],
      );
      expect(noReason.message).toBe("reason_required");
      await client.query("select public.admin_set_instructor_status($1, 'rejected', 'الصفحة ناقصة')", [
        instructor,
      ]);
      const invalid = await expectDbError(
        client,
        "select public.admin_set_instructor_status($1, 'suspended', 'x')",
        [instructor],
      );
      expect(invalid.message).toBe("invalid_transition:rejected");

      await client.query("select public.admin_set_instructor_status($1, 'approved')", [instructor]);
      await client.query("select public.admin_set_instructor_status($1, 'suspended', 'شكاوى')", [instructor]);
      await actAsSystem(client);
      const { rows } = await client.query(
        "select status, status_reason, approved_by from public.instructor_profiles where user_id = $1",
        [instructor],
      );
      expect(rows[0]).toMatchObject({ status: "suspended", status_reason: "شكاوى", approved_by: admin });
      expect(await lastAudit(client, "instructor.suspended")).toMatchObject({
        actor_id: admin,
        before_data: { status: "approved", status_reason: null },
        after_data: { status: "suspended", status_reason: "شكاوى" },
      });
    });
  });

  it("moderates courses with the publication rules", async () => {
    await inRollbackTransaction(client, async () => {
      const admin = await createUser(client, "admin");
      const instructor = await createUser(client, "instructor");
      const courseId = await pendingCourse(client, instructor);

      await actAs(client, "authenticated", admin);
      // No trial/subscription yet → no listing access.
      const noAccess = await expectDbError(client, "select public.admin_moderate_course($1, 'approve')", [
        courseId,
      ]);
      expect(noAccess.message).toBe("subscription_required");

      await actAsSystem(client);
      await trial(client, instructor, "basic");
      await createCompleteCourse(client, instructor); // fills the Basic plan's single slot
      await actAs(client, "authenticated", admin);
      const full = await expectDbError(client, "select public.admin_moderate_course($1, 'approve')", [
        courseId,
      ]);
      expect(full.message).toBe("plan_limit_reached:1");

      await actAsSystem(client);
      await client.query(
        "update public.instructor_subscriptions set plan_id = (select id from public.subscription_plans where code = 'standard') where instructor_id = $1",
        [instructor],
      );
      await actAs(client, "authenticated", admin);
      const approved = await client.query<{ status: string }>(
        "select public.admin_moderate_course($1, 'approve') as status",
        [courseId],
      );
      expect(approved.rows[0]!.status).toBe("published");

      const reasonless = await expectDbError(client, "select public.admin_moderate_course($1, 'suspend')", [
        courseId,
      ]);
      expect(reasonless.message).toBe("reason_required");
      await client.query("select public.admin_moderate_course($1, 'suspend', 'محتوى غير مناسب')", [courseId]);

      // The instructor can't touch a suspended course.
      await actAs(client, "authenticated", instructor);
      const locked = await expectDbError(client, "update public.courses set status = 'draft' where id = $1", [
        courseId,
      ]);
      expect(locked.code).toBe("42501");

      await actAs(client, "authenticated", admin);
      const reinstated = await client.query<{ status: string }>(
        "select public.admin_moderate_course($1, 'reinstate') as status",
        [courseId],
      );
      expect(reinstated.rows[0]!.status).toBe("published");

      // Rejecting sends a pending course back to draft with the reason.
      await actAsSystem(client);
      const second = await pendingCourse(client, instructor);
      await actAs(client, "authenticated", admin);
      await client.query("select public.admin_moderate_course($1, 'reject', 'الصورة غير واضحة')", [second]);
      await actAsSystem(client);
      const { rows } = await client.query("select status, status_reason from public.courses where id = $1", [
        second,
      ]);
      expect(rows[0]).toEqual({ status: "draft", status_reason: "الصورة غير واضحة" });
      expect(await lastAudit(client, "course.rejected")).toMatchObject({
        actor_id: admin,
        after_data: { status: "draft" },
      });
    });
  });

  it("suspends accounts (not one's own) and hides a suspended instructor", async () => {
    await inRollbackTransaction(client, async () => {
      const admin = await createUser(client, "admin");
      const instructor = await createUser(client, "instructor");
      await actAs(client, "authenticated", admin);
      const self = await expectDbError(
        client,
        "select public.admin_set_account_status($1, 'suspended', 'x')",
        [admin],
      );
      expect(self.message).toBe("cannot_change_self");

      await client.query("select public.admin_set_account_status($1, 'suspended', 'احتيال')", [instructor]);
      await actAsSystem(client);
      const { rows } = await client.query(
        `select u.status as account, p.status as profile from public.users u
           join public.instructor_profiles p on p.user_id = u.id where u.id = $1`,
        [instructor],
      );
      expect(rows[0]).toEqual({ account: "suspended", profile: "suspended" });

      // The suspended user has no role any more: they can't act.
      await actAs(client, "authenticated", instructor);
      const role = await client.query("select public.current_user_role() as role");
      expect(role.rows[0].role).toBeNull();

      await actAs(client, "authenticated", admin);
      await client.query("select public.admin_set_account_status($1, 'active')", [instructor]);
      await actAsSystem(client);
      const after = await client.query("select status from public.instructor_profiles where user_id = $1", [
        instructor,
      ]);
      expect(after.rows[0].status).toBe("suspended"); // reinstated separately
    });
  });

  it("manages categories and cities without code changes, refusing to deactivate used ones", async () => {
    await inRollbackTransaction(client, async () => {
      const admin = await createUser(client, "admin");
      const instructor = await createUser(client, "instructor");
      await createCompleteCourse(client, instructor); // listed course in swimming / jatt
      await actAs(client, "authenticated", admin);

      const region = await client.query<{ id: string }>(
        "select id from public.regions where slug = 'triangle'",
      );
      const city = await client.query<{ id: string }>(
        `select public.admin_save_location(null, $1, 'taibe', '{"ar":"الطيبة","he":"טייבה"}'::jsonb, null, null, 4, true) as id`,
        [region.rows[0]!.id],
      );
      const visible = await client.query("select 1 from public.locations where id = $1 and is_active", [
        city.rows[0]!.id,
      ]);
      expect(visible.rowCount).toBe(1);

      const taken = await expectDbError(
        client,
        `select public.admin_save_location(null, $1, 'jatt', '{"ar":"جت"}'::jsonb, null, null, 0, true)`,
        [region.rows[0]!.id],
      );
      expect(taken.message).toBe("slug_taken");

      const jatt = await client.query<{ id: string; region_id: string }>(
        "select id, region_id from public.locations where slug = 'jatt'",
      );
      const used = await expectDbError(
        client,
        `select public.admin_save_location($1, $2, 'jatt', '{"ar":"جت"}'::jsonb, null, null, 0, false)`,
        [jatt.rows[0]!.id, jatt.rows[0]!.region_id],
      );
      expect(used.message).toMatch(/^in_use:\d+$/);

      const category = await client.query<{ id: string }>(
        `select public.admin_save_category(null, 'robotics-kids', '{"ar":"روبوتات"}'::jsonb, null, 'cpu', 20, true) as id`,
      );
      await client.query(
        `select public.admin_save_category($1, 'robotics-kids', '{"ar":"روبوتات للأطفال"}'::jsonb, null, 'cpu', 20, false)`,
        [category.rows[0]!.id],
      );
      await actAsSystem(client);
      expect(await lastAudit(client, "category.updated")).toMatchObject({
        before_data: { is_active: true, name: { ar: "روبوتات" } },
        after_data: { is_active: false, name: { ar: "روبوتات للأطفال" } },
      });
    });
  });

  it("updates settings and plans with type checks and an audit trail", async () => {
    await inRollbackTransaction(client, async () => {
      const admin = await createUser(client, "admin");
      await actAs(client, "authenticated", admin);
      await client.query("select public.admin_update_setting('billing.commission_rate_bps', '1200'::jsonb)");
      const wrongType = await expectDbError(
        client,
        "select public.admin_update_setting('billing.commission_rate_bps', '\"12%\"'::jsonb)",
      );
      expect(wrongType.message).toBe("invalid_setting_value");
      const unknown = await expectDbError(client, "select public.admin_update_setting('nope', '1'::jsonb)");
      expect(unknown.code).toBe("P0002");

      const plans = await client.query<{ id: string }>(
        "select id from public.subscription_plans order by sort_order",
      );
      await client.query(
        `select public.admin_update_plan($1, '{"ar":"أساسية"}'::jsonb, null, 1500, 2, 1, true)`,
        [plans.rows[0]!.id],
      );
      // Deactivating plans is allowed until only one active plan is left.
      await client.query(`select public.admin_update_plan($1, '{"ar":"ب"}'::jsonb, null, 1, 1, 2, false)`, [
        plans.rows[1]!.id,
      ]);
      await client.query(`select public.admin_update_plan($1, '{"ar":"أ"}'::jsonb, null, 1, 1, 1, false)`, [
        plans.rows[0]!.id,
      ]);
      const last = await expectDbError(
        client,
        `select public.admin_update_plan($1, '{"ar":"ج"}'::jsonb, null, 1, null, 3, false)`,
        [plans.rows[2]!.id],
      );
      expect(last.message).toBe("last_active_plan");

      await actAsSystem(client);
      const setting = await client.query(
        "select value, updated_by from public.platform_settings where key = 'billing.commission_rate_bps'",
      );
      expect(setting.rows[0]).toEqual({ value: 1200, updated_by: admin });
      expect(await lastAudit(client, "settings.updated")).toMatchObject({
        before_data: { value: 1000 },
        after_data: { value: 1200 },
      });
    });
  });

  it("records payouts and instructor payments against the ledger balance", async () => {
    await inRollbackTransaction(client, async () => {
      const admin = await createUser(client, "admin");
      const instructor = await createUser(client, "instructor");
      // Ledger: ₪500 online − ₪50 commission − ₪100 refund = ₪350 owed to the instructor.
      await client.query(
        `insert into public.financial_ledger_entries (instructor_id, entry_type, amount_agorot)
         values ($1, 'online_payment', 50000), ($1, 'commission', -5000), ($1, 'refund', -10000)`,
        [instructor],
      );
      await actAs(client, "authenticated", admin);
      const noRef = await expectDbError(client, "select public.admin_record_payout($1, ' ')", [instructor]);
      expect(noRef.message).toBe("reference_required");
      const owesNothing = await expectDbError(
        client,
        "select public.admin_record_instructor_payment($1, 100, 'x')",
        [instructor],
      );
      expect(owesNothing.message).toBe("invalid_amount:0");

      await client.query("select public.admin_record_payout($1, 'BANK-001')", [instructor]);
      const again = await expectDbError(client, "select public.admin_record_payout($1, 'BANK-002')", [
        instructor,
      ]);
      expect(again.message).toBe("nothing_to_pay");

      await actAsSystem(client);
      const settlement = await client.query(
        `select gross_collected_agorot, commission_agorot, refunds_agorot, adjustments_agorot, net_payout_agorot, status
           from public.instructor_settlements where instructor_id = $1`,
        [instructor],
      );
      expect(settlement.rows[0]).toEqual({
        gross_collected_agorot: 50000,
        commission_agorot: 5000,
        refunds_agorot: 10000,
        adjustments_agorot: 0,
        net_payout_agorot: 35000,
        status: "paid",
      });
      const balance = await client.query("select public.instructor_ledger_balance($1) as b", [instructor]);
      expect(balance.rows[0].b).toBe(0);

      // Commission on a cash booking: the instructor owes ₪60 and pays ₪40 of it.
      await client.query(
        "insert into public.financial_ledger_entries (instructor_id, entry_type, amount_agorot) values ($1, 'commission', -6000)",
        [instructor],
      );
      await actAs(client, "authenticated", admin);
      const tooMuch = await expectDbError(
        client,
        "select public.admin_record_instructor_payment($1, 7000, 'x')",
        [instructor],
      );
      expect(tooMuch.message).toBe("invalid_amount:6000");
      await client.query("select public.admin_record_instructor_payment($1, 4000, 'BIT-77')", [instructor]);
      await actAsSystem(client);
      const after = await client.query("select public.instructor_ledger_balance($1) as b", [instructor]);
      expect(after.rows[0].b).toBe(-2000);
    });
  });

  it("retries or manually completes a failed refund", async () => {
    await inRollbackTransaction(client, async () => {
      const admin = await createUser(client, "admin");
      const instructor = await createUser(client, "instructor");
      const parent = await createUser(client, "parent");
      const courseId = await createCompleteCourse(client, instructor);
      const child = await client.query<{ id: string }>(
        "insert into public.children (parent_id, first_name, birth_date) values ($1, 'آدم', current_date - 3000) returning id",
        [parent],
      );
      const booking = await client.query<{ id: string }>(
        `insert into public.bookings (course_id, parent_id, child_id, status, payment_status, payment_option,
           course_price_agorot, commission_rate_bps, commission_agorot, amount_online_agorot, amount_offline_agorot,
           canceled_at, canceled_by_role, cancel_reason)
         values ($1, $2, $3, 'canceled', 'paid', 'full_online', 50000, 1000, 5000, 50000, 0, now(), 'admin', 'x')
         returning id`,
        [courseId, parent, child.rows[0]!.id],
      );
      const payment = await client.query<{ id: string }>(
        `insert into public.payments (booking_id, provider, provider_reference, method, kind, amount_agorot, status, succeeded_at)
         values ($1, 'simulated', 'sim_1', 'card', 'full', 50000, 'succeeded', now()) returning id`,
        [booking.rows[0]!.id],
      );
      const refund = await client.query<{ id: string }>(
        `insert into public.refunds (payment_id, booking_id, amount_agorot, status, failure_reason)
         values ($1, $2, 50000, 'failed', 'provider_down') returning id`,
        [payment.rows[0]!.id, booking.rows[0]!.id],
      );
      const refundId = refund.rows[0]!.id;

      await actAs(client, "authenticated", admin);
      await client.query("select public.admin_retry_refund($1)", [refundId]);
      const notFailed = await expectDbError(client, "select public.admin_retry_refund($1)", [refundId]);
      expect(notFailed.message).toBe("invalid_transition:processing");
      await client.query("select public.admin_complete_refund_manually($1, 'تحويل بنكي 55')", [refundId]);

      await actAsSystem(client);
      const done = await client.query(
        `select r.status, r.provider_reference, b.payment_status from public.refunds r
           join public.bookings b on b.id = r.booking_id where r.id = $1`,
        [refundId],
      );
      expect(done.rows[0]).toEqual({
        status: "succeeded",
        provider_reference: "manual:تحويل بنكي 55",
        payment_status: "refunded",
      });
      const ledger = await client.query(
        "select amount_agorot from public.financial_ledger_entries where refund_id = $1",
        [refundId],
      );
      expect(ledger.rows).toEqual([{ amount_agorot: -50000 }]);
    });
  });
});
