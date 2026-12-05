/**
 * Schema integrity: constraints that encode core business invariants.
 * Requires TEST_DATABASE_URL (run with `npm run test:db`).
 */
import type { Client } from "pg";
import {
  TEST_DATABASE_URL,
  connect,
  createCompleteCourse,
  createUser,
  expectDbError,
  inRollbackTransaction,
  referenceIds,
} from "./db-test-utils";

describe.skipIf(!TEST_DATABASE_URL)("database schema integrity", () => {
  let client: Client;

  beforeAll(async () => {
    client = await connect();
  });
  afterAll(async () => {
    await client?.end();
  });

  it("enables row-level security on every public table", async () => {
    const { rows } = await client.query<{ relname: string }>(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`,
    );
    expect(rows.map((r) => r.relname)).toEqual([]);
  });

  it("seeds the initial reference data with the configured prices", async () => {
    const locations = await client.query("select slug from public.locations order by sort_order");
    expect(locations.rows.map((r) => r.slug)).toEqual(["baqa-al-gharbiyye", "jatt", "zemer"]);

    const categories = await client.query("select count(*)::int as count from public.categories");
    expect(categories.rows[0].count).toBe(16);

    const plans = await client.query(
      "select code, max_active_courses, monthly_price_agorot from public.subscription_plans order by sort_order",
    );
    expect(plans.rows).toEqual([
      { code: "basic", max_active_courses: 1, monthly_price_agorot: 1000 },
      { code: "standard", max_active_courses: 5, monthly_price_agorot: 2000 },
      { code: "unlimited", max_active_courses: null, monthly_price_agorot: 3000 },
    ]);

    const addon = await client.query(
      "select monthly_price_agorot from public.subscription_addons where code = 'booking_payments'",
    );
    expect(addon.rows[0].monthly_price_agorot).toBe(2000);

    const commission = await client.query(
      "select value from public.platform_settings where key = 'billing.commission_rate_bps'",
    );
    expect(commission.rows[0].value).toBe(1000);
  });

  it("rejects localized names without Arabic or with unknown locales", async () => {
    await inRollbackTransaction(client, async () => {
      const missingArabic = await expectDbError(
        client,
        `insert into public.categories (slug, name) values ('x-test', '{"en": "Test"}')`,
      );
      expect(missingArabic.code).toBe("23514");
      const unknownLocale = await expectDbError(
        client,
        `insert into public.categories (slug, name) values ('y-test', '{"ar": "اختبار", "fr": "Test"}')`,
      );
      expect(unknownLocale.code).toBe("23514");
    });
  });

  it("allows incomplete drafts but blocks publishing courses without price or dates", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      await client.query("insert into public.courses (instructor_id, title) values ($1, 'مسودة')", [
        instructorId,
      ]);

      const { categoryId, locationId } = await referenceIds(client);
      const error = await expectDbError(
        client,
        `insert into public.courses (instructor_id, category_id, location_id, title, description, min_age, max_age,
           start_date, end_date, sessions_count, capacity, cover_image_path, status)
         values ($1, $2, $3, 'دورة بلا سعر', 'وصف مفصل للدورة يكفي لتجاوز الحد الأدنى.', 5, 9,
           current_date, current_date + 30, 8, 10, 'x.jpg', 'published')`,
        [instructorId, categoryId, locationId],
      );
      expect(error.message).toContain("courses_publication_requirements");
    });
  });

  it("rejects zero/negative prices, inverted dates and inverted age ranges", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      for (const [column, value] of [
        ["price_agorot", "0"],
        ["price_agorot", "-100"],
      ] as const) {
        const error = await expectDbError(
          client,
          `insert into public.courses (instructor_id, ${column}) values ($1, ${value})`,
          [instructorId],
        );
        expect(error.code).toBe("23514");
      }
      const dates = await expectDbError(
        client,
        "insert into public.courses (instructor_id, start_date, end_date) values ($1, current_date, current_date - 1)",
        [instructorId],
      );
      expect(dates.message).toContain("courses_date_range");
      const ages = await expectDbError(
        client,
        "insert into public.courses (instructor_id, min_age, max_age) values ($1, 10, 6)",
        [instructorId],
      );
      expect(ages.message).toContain("courses_age_range");
    });
  });

  it("makes overbooking impossible at the database level", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      const courseId = await createCompleteCourse(client, instructorId, { capacity: 2 });
      await client.query("update public.courses set reserved_seats = 2 where id = $1", [courseId]);
      const error = await expectDbError(
        client,
        "update public.courses set reserved_seats = 3 where id = $1",
        [courseId],
      );
      expect(error.message).toContain("courses_capacity_not_exceeded");
    });
  });

  it("prevents duplicate active bookings and inconsistent commission snapshots", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      const parentId = await createUser(client, "parent");
      const courseId = await createCompleteCourse(client, instructorId);
      const child = await client.query<{ id: string }>(
        "insert into public.children (parent_id, first_name, birth_date) values ($1, 'سلمى', '2018-03-01') returning id",
        [parentId],
      );
      const childId = child.rows[0]!.id;
      const insertBooking = `
        insert into public.bookings (course_id, parent_id, child_id, payment_option, course_price_agorot,
          commission_rate_bps, commission_agorot, amount_online_agorot, amount_offline_agorot, deposit_agorot)
        values ($1, $2, $3, $4, 50000, 1000, $5, $6, $7, $8) returning instructor_id`;

      // ₪500 course, deposit ₪100 online: commission is still 10% of the FULL price (₪50).
      const first = await client.query(insertBooking, [
        courseId,
        parentId,
        childId,
        "deposit_online",
        5000,
        10000,
        40000,
        10000,
      ]);
      expect(first.rows[0].instructor_id).toBe(instructorId);

      const duplicate = await expectDbError(client, insertBooking, [
        courseId,
        parentId,
        childId,
        "full_online",
        5000,
        50000,
        0,
        null,
      ]);
      expect(duplicate.message).toContain("bookings_one_active_per_child");

      await client.query(
        "update public.bookings set status = 'canceled', canceled_at = now(), canceled_by_role = 'parent'",
      );
      const wrongCommission = await expectDbError(client, insertBooking, [
        courseId,
        parentId,
        childId,
        "full_online",
        1000,
        50000,
        0,
        null,
      ]);
      expect(wrongCommission.message).toContain("bookings_commission_matches_rate");

      const unbalanced = await expectDbError(client, insertBooking, [
        courseId,
        parentId,
        childId,
        "cash",
        5000,
        0,
        10000,
        null,
      ]);
      expect(unbalanced.message).toContain("bookings_amounts_cover_price");
    });
  });

  it("keeps the financial ledger and audit log append-only", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      await client.query(
        "insert into public.financial_ledger_entries (instructor_id, entry_type, amount_agorot) values ($1, 'adjustment', 100)",
        [instructorId],
      );
      const update = await expectDbError(
        client,
        "update public.financial_ledger_entries set amount_agorot = 1",
      );
      expect(update.message).toContain("append-only");
      const del = await expectDbError(client, "delete from public.financial_ledger_entries");
      expect(del.message).toContain("append-only");

      await client.query(
        "insert into public.audit_logs (action, entity_type) values ('settings.updated', 'platform_setting')",
      );
      const auditDelete = await expectDbError(client, "delete from public.audit_logs");
      expect(auditDelete.message).toContain("append-only");
    });
  });

  it("requires consent for auto-renewal and allows one open subscription and one trial", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      const plan = await client.query<{ id: string }>(
        "select id from public.subscription_plans where code = 'basic'",
      );
      const planId = plan.rows[0]!.id;

      const noConsent = await expectDbError(
        client,
        "insert into public.instructor_subscriptions (instructor_id, plan_id, status, auto_renew) values ($1, $2, 'active', true)",
        [instructorId, planId],
      );
      expect(noConsent.message).toContain("instructor_subscriptions_renewal_consent");

      await client.query(
        `insert into public.instructor_subscriptions (instructor_id, plan_id, status, trial_starts_at, trial_ends_at)
         values ($1, $2, 'trialing', now(), now() + interval '6 months')`,
        [instructorId, planId],
      );
      const secondOpen = await expectDbError(
        client,
        "insert into public.instructor_subscriptions (instructor_id, plan_id, status) values ($1, $2, 'active')",
        [instructorId, planId],
      );
      expect(secondOpen.message).toContain("instructor_subscriptions_one_open");

      await client.query(
        "update public.instructor_subscriptions set status = 'canceled', canceled_at = now()",
      );
      const secondTrial = await expectDbError(
        client,
        `insert into public.instructor_subscriptions (instructor_id, plan_id, status, trial_starts_at, trial_ends_at)
         values ($1, $2, 'trialing', now(), now() + interval '6 months')`,
        [instructorId, planId],
      );
      expect(secondTrial.message).toContain("instructor_subscriptions_one_trial");
    });
  });
});
