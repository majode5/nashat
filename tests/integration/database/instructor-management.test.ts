/**
 * Stage 4 database rules: course submission, plan limits, the free trial,
 * marketplace visibility by subscription, seat status and scheduled maintenance.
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

async function addSlot(client: Client, courseId: string, day = 1): Promise<void> {
  await client.query(
    "insert into public.course_schedules (course_id, day_of_week, start_time, end_time) values ($1, $2, '16:00', '17:00')",
    [courseId, day],
  );
}

/** Gives the instructor a running trial on the given plan (as the system). */
async function giveTrial(client: Client, instructorId: string, plan = "standard"): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    `insert into public.instructor_subscriptions (instructor_id, plan_id, status, trial_starts_at, trial_ends_at)
     select $1, id, 'trialing', now() - interval '1 day', now() + interval '6 months'
     from public.subscription_plans where code = $2
     returning id`,
    [instructorId, plan],
  );
  return rows[0]!.id;
}

async function setApproval(client: Client, required: boolean): Promise<void> {
  await client.query(
    "update public.platform_settings set value = $1::jsonb where key = 'courses.require_admin_approval'",
    [JSON.stringify(required)],
  );
}

async function statusOf(client: Client, courseId: string): Promise<string> {
  const { rows } = await client.query<{ status: string }>("select status from public.courses where id = $1", [
    courseId,
  ]);
  return rows[0]!.status;
}

describe.skipIf(!TEST_DATABASE_URL)("instructor management rules", () => {
  let client: Client;

  beforeAll(async () => {
    client = await connect();
  });
  afterAll(async () => {
    await client?.end();
  });

  it("lists every missing publication requirement, including the weekly schedule", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      const { rows: created } = await client.query<{ id: string }>(
        "insert into public.courses (instructor_id, title) values ($1, 'دورة ناقصة') returning id",
        [instructorId],
      );
      const draftId = created[0]!.id;
      await actAs(client, "authenticated", instructorId);
      const { rows } = await client.query<{ issues: string[] }>(
        "select public.course_publication_issues($1) as issues",
        [draftId],
      );
      expect(rows[0]!.issues).toEqual([
        "description",
        "category",
        "location",
        "ages",
        "price",
        "dates",
        "sessions",
        "capacity",
        "cover",
        "schedule",
      ]);
    });
  });

  it("hides a course's requirement check from other users", async () => {
    await inRollbackTransaction(client, async () => {
      const ownerId = await createUser(client, "instructor");
      const otherId = await createUser(client, "instructor");
      const courseId = await createCompleteCourse(client, ownerId, { status: "draft" });
      await actAs(client, "authenticated", otherId);
      const error = await expectDbError(client, "select public.course_publication_issues($1)", [courseId]);
      expect(error.code).toBe("P0002");
    });
  });

  it("submits a complete course for approval, or publishes it directly when approval is off", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      await giveTrial(client, instructorId);
      const first = await createCompleteCourse(client, instructorId, { status: "draft" });
      const second = await createCompleteCourse(client, instructorId, { status: "draft" });
      await addSlot(client, first);
      await addSlot(client, second);

      await actAs(client, "authenticated", instructorId);
      const submitted = await client.query<{ status: string }>("select public.submit_course($1) as status", [
        first,
      ]);
      expect(submitted.rows[0]!.status).toBe("pending_approval");

      await actAsSystem(client);
      await setApproval(client, false);
      await actAs(client, "authenticated", instructorId);
      const published = await client.query<{ status: string }>("select public.submit_course($1) as status", [
        second,
      ]);
      expect(published.rows[0]!.status).toBe("published");
      const { rows } = await client.query<{ published_at: Date | null }>(
        "select published_at from public.courses where id = $1",
        [second],
      );
      expect(rows[0]!.published_at).not.toBeNull();
    });
  });

  it("refuses to submit incomplete courses with the list of missing fields", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      await giveTrial(client, instructorId);
      const courseId = await createCompleteCourse(client, instructorId, { status: "draft" });
      await actAs(client, "authenticated", instructorId);
      const error = await expectDbError(client, "select public.submit_course($1)", [courseId]);
      expect(error.code).toBe("P0001");
      expect(error.message).toBe("course_incomplete:schedule");
    });
  });

  it("requires an approved instructor with a running trial or subscription", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      const courseId = await createCompleteCourse(client, instructorId, { status: "draft" });
      await addSlot(client, courseId);

      await actAs(client, "authenticated", instructorId);
      const noPlan = await expectDbError(client, "select public.submit_course($1)", [courseId]);
      expect(noPlan.message).toBe("subscription_required");

      await actAsSystem(client);
      await giveTrial(client, instructorId);
      await client.query("update public.instructor_profiles set status = 'pending' where user_id = $1", [
        instructorId,
      ]);
      await actAs(client, "authenticated", instructorId);
      const pending = await expectDbError(client, "select public.submit_course($1)", [courseId]);
      expect(pending.message).toBe("instructor_not_approved");
    });
  });

  it("enforces the plan's active-course limit", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      await giveTrial(client, instructorId, "basic");
      await createCompleteCourse(client, instructorId, { status: "published" });
      const extra = await createCompleteCourse(client, instructorId, { status: "draft" });
      await addSlot(client, extra);

      await actAs(client, "authenticated", instructorId);
      const error = await expectDbError(client, "select public.submit_course($1)", [extra]);
      expect(error.message).toBe("plan_limit_reached:1");
    });
  });

  it("lets instructors only draft or archive their courses directly", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      const draftId = await createCompleteCourse(client, instructorId, { status: "draft" });
      const completedId = await createCompleteCourse(client, instructorId, { status: "completed" });
      await actAs(client, "authenticated", instructorId);

      const selfSubmit = await expectDbError(
        client,
        "update public.courses set status = 'pending_approval' where id = $1",
        [draftId],
      );
      expect(selfSubmit.code).toBe("42501");

      const reopen = await expectDbError(client, "update public.courses set status = 'draft' where id = $1", [
        completedId,
      ]);
      expect(reopen.code).toBe("42501");
      await client.query("update public.courses set status = 'archived' where id = $1", [completedId]);
      const reopenArchived = await expectDbError(
        client,
        "update public.courses set status = 'draft' where id = $1",
        [completedId],
      );
      expect(reopenArchived.code).toBe("42501");

      const reason = await expectDbError(
        client,
        "update public.courses set status_reason = 'approved by me' where id = $1",
        [draftId],
      );
      expect(reason.code).toBe("42501");
    });
  });

  it("starts the free trial once, from the configured length, on the chosen plan", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      await actAs(client, "authenticated", instructorId);
      await client.query("select public.start_instructor_trial('standard', true)");

      const { rows } = await client.query<{ status: string; months: number; plan: string; addons: number }>(
        `select s.status,
                round(extract(epoch from (s.trial_ends_at - s.trial_starts_at)) / 86400 / 30)::int as months,
                p.code as plan,
                (select count(*)::int from public.instructor_subscription_addons a
                  where a.subscription_id = s.id and a.status = 'active') as addons
         from public.instructor_subscriptions s join public.subscription_plans p on p.id = s.plan_id
         where s.instructor_id = $1`,
        [instructorId],
      );
      expect(rows[0]).toMatchObject({ status: "trialing", months: 6, plan: "standard", addons: 1 });

      const again = await expectDbError(client, "select public.start_instructor_trial('basic')");
      expect(again.message).toBe("trial_already_used");

      await client.query("select public.set_booking_addon(false)");
      await client.query("select public.change_subscription_plan('unlimited')");
      await client.query("select public.set_subscription_cancellation(true)");
      const after = await client.query<{ plan: string; cancel: boolean; addons: number }>(
        `select p.code as plan, s.cancel_at_period_end as cancel,
                (select count(*)::int from public.instructor_subscription_addons a
                  where a.subscription_id = s.id and a.status = 'active') as addons
         from public.instructor_subscriptions s join public.subscription_plans p on p.id = s.plan_id
         where s.instructor_id = $1`,
        [instructorId],
      );
      expect(after.rows[0]).toEqual({ plan: "unlimited", cancel: true, addons: 0 });
    });
  });

  it("refuses the trial for pending instructors and parents", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      const parentId = await createUser(client, "parent");
      await client.query("update public.instructor_profiles set status = 'pending' where user_id = $1", [
        instructorId,
      ]);
      await actAs(client, "authenticated", instructorId);
      const pending = await expectDbError(client, "select public.start_instructor_trial('basic')");
      expect(pending.message).toBe("instructor_not_approved");

      await actAsSystem(client);
      await actAs(client, "authenticated", parentId);
      const parent = await expectDbError(client, "select public.start_instructor_trial('basic')");
      expect(parent.code).toBe("42501");
    });
  });

  it("refuses a plan smaller than the number of listed courses", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      await giveTrial(client, instructorId, "standard");
      await createCompleteCourse(client, instructorId, { status: "published" });
      await createCompleteCourse(client, instructorId, { status: "published" });
      await actAs(client, "authenticated", instructorId);
      const error = await expectDbError(client, "select public.change_subscription_plan('basic')");
      expect(error.message).toBe("plan_below_usage:2");
    });
  });

  it("lists courses publicly only while the instructor's trial or subscription runs", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      const courseId = await createCompleteCourse(client, instructorId, { status: "published" });
      const listed = async () =>
        (await client.query("select 1 from public.public_course_listings where id = $1", [courseId]))
          .rowCount;

      expect(await listed()).toBe(0);
      const subscriptionId = await giveTrial(client, instructorId);
      expect(await listed()).toBe(1);

      await client.query(
        "update public.instructor_subscriptions set trial_starts_at = now() - interval '7 months', trial_ends_at = now() - interval '1 day' where id = $1",
        [subscriptionId],
      );
      expect(await listed()).toBe(0);
    });
  });

  it("turns a course full when the last seat is taken, and reopens it when seats free up", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      const courseId = await createCompleteCourse(client, instructorId, { status: "published", capacity: 2 });
      await client.query("update public.courses set reserved_seats = 2 where id = $1", [courseId]);
      expect(await statusOf(client, courseId)).toBe("full");

      await actAs(client, "authenticated", instructorId);
      await client.query("update public.courses set capacity = 3 where id = $1", [courseId]);
      expect(await statusOf(client, courseId)).toBe("published");
    });
  });

  it("returns a listed course to draft when its last schedule slot is removed", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      const courseId = await createCompleteCourse(client, instructorId, { status: "published" });
      await addSlot(client, courseId, 1);
      await addSlot(client, courseId, 3);
      await actAs(client, "authenticated", instructorId);

      await client.query("delete from public.course_schedules where course_id = $1 and day_of_week = 1", [
        courseId,
      ]);
      await client.query("set constraints all immediate");
      expect(await statusOf(client, courseId)).toBe("published");

      // Replacing the schedule inside one transaction keeps the course listed.
      await client.query("set constraints all deferred");
      await client.query("delete from public.course_schedules where course_id = $1", [courseId]);
      await addSlot(client, courseId, 2);
      await client.query("set constraints all immediate");
      expect(await statusOf(client, courseId)).toBe("published");

      await client.query("delete from public.course_schedules where course_id = $1", [courseId]);
      await client.query("set constraints all immediate");
      expect(await statusOf(client, courseId)).toBe("draft");
    });
  });

  it("runs maintenance: ended courses, incomplete listings and ended trials", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      const subscriptionId = await giveTrial(client, instructorId);
      const ended = await createCompleteCourse(client, instructorId, { status: "published" });
      const incomplete = await createCompleteCourse(client, instructorId, { status: "published" });
      const healthy = await createCompleteCourse(client, instructorId, { status: "published" });
      await addSlot(client, ended);
      await addSlot(client, healthy);
      await client.query(
        "update public.courses set start_date = current_date - 60, end_date = current_date - 2 where id = $1",
        [ended],
      );
      await client.query(
        "update public.instructor_subscriptions set trial_starts_at = now() - interval '7 months', trial_ends_at = now() - interval '1 hour' where id = $1",
        [subscriptionId],
      );

      const { rows } = await client.query<{ result: Record<string, number> }>(
        "select public.run_maintenance() as result",
      );
      // Counts cover the whole database (demo data too), so only lower bounds.
      expect(rows[0]!.result.courses_expired).toBeGreaterThanOrEqual(1);
      expect(rows[0]!.result.trials_ended).toBeGreaterThanOrEqual(1);
      expect(rows[0]!.result.courses_reverted_to_draft).toBeGreaterThanOrEqual(1);
      expect(await statusOf(client, ended)).toBe("expired");
      expect(await statusOf(client, incomplete)).toBe("draft");
      expect(await statusOf(client, healthy)).toBe("published");
      const sub = await client.query<{ status: string }>(
        "select status from public.instructor_subscriptions where id = $1",
        [subscriptionId],
      );
      expect(sub.rows[0]!.status).toBe("past_due");

      await actAs(client, "authenticated", instructorId);
      const denied = await expectDbError(client, "select public.run_maintenance()");
      expect(denied.code).toBe("42501");
    });
  });
});
