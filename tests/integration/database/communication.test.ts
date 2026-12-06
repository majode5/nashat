/**
 * Stage 7 database rules: conversations and messages (participants only,
 * held messages with contact details, locks), notifications emitted by
 * triggers, reviews (eligibility, rating caches, replies, reports),
 * moderation and the scheduled notification jobs.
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

interface Setup {
  instructorId: string;
  parentId: string;
  childId: string;
  courseId: string;
  subscriptionId: string;
}

/** An instructor on a trial with the booking add-on, a listed bookable course and a parent with a child. */
async function setup(client: Client, options: { addon?: boolean } = {}): Promise<Setup> {
  const instructorId = await createUser(client, "instructor", "مدرّب السباحة");
  const { rows } = await client.query<{ id: string }>(
    `insert into public.instructor_subscriptions (instructor_id, plan_id, status, trial_starts_at, trial_ends_at)
     select $1, id, 'trialing', now() - interval '1 day', now() + interval '6 months'
     from public.subscription_plans where code = 'standard' returning id`,
    [instructorId],
  );
  if (options.addon ?? true) {
    await client.query(
      `insert into public.instructor_subscription_addons (subscription_id, addon_id)
       select $1, id from public.subscription_addons where code = 'booking_payments'`,
      [rows[0]!.id],
    );
  }
  const courseId = await createCompleteCourse(client, instructorId, { price: 50000 });
  await client.query(
    "update public.courses set booking_enabled = true, allow_cash_payment = true where id = $1",
    [courseId],
  );
  const parentId = await createUser(client, "parent", "نور الهدى عيسى");
  await client.query("update public.users set phone = '+972501234567' where id = $1", [parentId]);
  const child = await client.query<{ id: string }>(
    `insert into public.children (parent_id, first_name, birth_date)
     values ($1, 'سلمى', (current_date - interval '8 years 30 days')::date) returning id`,
    [parentId],
  );
  return { instructorId, parentId, childId: child.rows[0]!.id, courseId, subscriptionId: rows[0]!.id };
}

async function notificationsOf(client: Client, userId: string) {
  await actAsSystem(client);
  const { rows } = await client.query<{
    type: string;
    link_path: string;
    data: Record<string, unknown>;
    read_at: string | null;
  }>(
    "select type, link_path, data, read_at from public.notifications where user_id = $1 order by created_at, id",
    [userId],
  );
  return rows;
}

async function setSetting(client: Client, key: string, value: unknown): Promise<void> {
  await actAsSystem(client);
  await client.query("update public.platform_settings set value = $2::jsonb where key = $1", [
    key,
    JSON.stringify(value),
  ]);
}

/** A confirmed cash booking (created by the parent, confirmed by the instructor). */
async function confirmedBooking(client: Client, s: Setup): Promise<string> {
  await actAs(client, "authenticated", s.parentId);
  const { rows } = await client.query<{ id: string }>(
    "select public.create_booking($1, $2, 'cash', null, null) as id",
    [s.courseId, s.childId],
  );
  await actAs(client, "authenticated", s.instructorId);
  await client.query("select public.confirm_booking($1)", [rows[0]!.id]);
  await actAsSystem(client);
  return rows[0]!.id;
}

describe.skipIf(!TEST_DATABASE_URL)("communication and reviews (PostgreSQL)", () => {
  let client: Client;
  beforeAll(async () => {
    client = await connect();
  });
  afterAll(async () => {
    await client.end();
  });

  it("detects contact details in Arabic and Latin text", async () => {
    await actAsSystem(client);
    const cases: [string, string[]][] = [
      ["اتصلوا على 050-123 4567", ["phone"]],
      ["رقمي ٠٥٠١٢٣٤٥٦٧", ["phone"]],
      ["+972 52 765 4321", ["phone"]],
      ["راسلوني على name@example.com", ["email", "link"]],
      ["التفاصيل في www.example.co.il", ["link"]],
      ["تواصلوا عبر الواتس", ["social"]],
      ["الدورة تبدأ 05/01/2027 الساعة 10 والسعر 1100 ₪", []],
      ["ابني عمره 8 سنوات", []],
    ];
    for (const [text, expected] of cases) {
      const { rows } = await client.query<{ found: string[] }>(
        "select public.detect_contact_details($1) as found",
        [text],
      );
      expect(rows[0]!.found, text).toEqual(expected);
    }
  });

  it("lets a parent ask an instructor, notifies each side once and tracks reading", async () => {
    await inRollbackTransaction(client, async () => {
      const s = await setup(client);
      const outsider = await createUser(client, "parent");

      await actAs(client, "authenticated", s.instructorId);
      const instructorStart = await expectDbError(
        client,
        "select public.start_conversation($1, null, 'مرحبا')",
        [s.instructorId],
      );
      expect(instructorStart.code).toBe("42501");

      await actAs(client, "authenticated", s.parentId);
      const empty = await expectDbError(client, "select public.start_conversation($1, $2, '   ')", [
        s.instructorId,
        s.courseId,
      ]);
      expect(empty.message).toBe("message_empty");
      const { rows } = await client.query<{ id: string }>(
        "select public.start_conversation($1, $2, 'هل يوجد مكان لطفلة عمرها 8؟') as id",
        [s.instructorId, s.courseId],
      );
      const conversationId = rows[0]!.id;
      // Asking again about the same course continues the same conversation.
      const again = await client.query<{ id: string }>(
        "select public.start_conversation($1, $2, 'وهل التدريب صباحًا؟') as id",
        [s.instructorId, s.courseId],
      );
      expect(again.rows[0]!.id).toBe(conversationId);

      let instructorNotes = await notificationsOf(client, s.instructorId);
      expect(instructorNotes.filter((n) => n.type === "message.received")).toHaveLength(1);
      expect(instructorNotes[0]).toMatchObject({ link_path: `/dashboard/messages/${conversationId}` });

      await actAs(client, "authenticated", outsider);
      const notMine = await expectDbError(client, "select public.send_message($1, 'مرحبا')", [
        conversationId,
      ]);
      expect(notMine.code).toBe("P0002");
      const hidden = await client.query("select id from public.messages where conversation_id = $1", [
        conversationId,
      ]);
      expect(hidden.rows).toHaveLength(0);

      await actAs(client, "authenticated", s.instructorId);
      await client.query("select public.mark_conversation_read($1)", [conversationId]);
      await client.query("select public.send_message($1, 'نعم، تبقّى مكانان.')", [conversationId]);
      instructorNotes = await notificationsOf(client, s.instructorId);
      expect(instructorNotes.every((n) => n.read_at !== null)).toBe(true);
      const parentNotes = await notificationsOf(client, s.parentId);
      expect(parentNotes.map((n) => n.type)).toEqual(["message.received"]);
      expect(parentNotes[0]!.link_path).toBe(`/account/messages/${conversationId}`);

      const { rows: conv } = await client.query(
        "select parent_last_read_at, instructor_last_read_at, last_message_at from public.conversations where id = $1",
        [conversationId],
      );
      expect(conv[0].instructor_last_read_at).not.toBeNull();
    });
  });

  it("holds messages with contact details when restrictions are on, until an administrator decides", async () => {
    await inRollbackTransaction(client, async () => {
      const s = await setup(client);
      const admin = await createUser(client, "admin");
      await setSetting(client, "messaging.contact_restrictions_enabled", true);

      await actAs(client, "authenticated", s.parentId);
      const { rows } = await client.query<{ id: string }>(
        "select public.start_conversation($1, null, 'سؤال عن الدورات') as id",
        [s.instructorId],
      );
      const conversationId = rows[0]!.id;
      await actAs(client, "authenticated", s.instructorId);
      const sent = await client.query<{ result: { status: string; flags: string[]; message_id: string } }>(
        "select public.send_message($1, 'كلّموني على 0521234567 أفضل') as result",
        [conversationId],
      );
      expect(sent.rows[0]!.result).toMatchObject({ status: "flagged", flags: ["phone"] });
      const messageId = sent.rows[0]!.result.message_id;

      // The sender sees it; the parent doesn't, and isn't notified.
      const own = await client.query("select id from public.messages where id = $1", [messageId]);
      expect(own.rows).toHaveLength(1);
      await actAs(client, "authenticated", s.parentId);
      const theirs = await client.query("select id from public.messages where id = $1", [messageId]);
      expect(theirs.rows).toHaveLength(0);
      expect(await notificationsOf(client, s.parentId)).toHaveLength(0);

      await actAs(client, "authenticated", s.parentId);
      const notAdmin = await expectDbError(client, "select public.admin_moderate_message($1, 'approve')", [
        messageId,
      ]);
      expect(notAdmin.code).toBe("42501");
      await actAs(client, "authenticated", admin);
      await client.query("select public.admin_moderate_message($1, 'approve')", [messageId]);
      expect((await notificationsOf(client, s.parentId)).map((n) => n.type)).toEqual(["message.received"]);
      await actAs(client, "authenticated", s.parentId);
      expect(
        (await client.query("select id from public.messages where id = $1", [messageId])).rows,
      ).toHaveLength(1);

      // Without the booking add-on the restriction doesn't apply.
      await actAsSystem(client);
      await client.query("delete from public.instructor_subscription_addons where subscription_id = $1", [
        s.subscriptionId,
      ]);
      await actAs(client, "authenticated", s.instructorId);
      const free = await client.query<{ result: { status: string } }>(
        "select public.send_message($1, 'رقمي 0521234567') as result",
        [conversationId],
      );
      expect(free.rows[0]!.result.status).toBe("visible");

      // A locked conversation accepts nothing.
      await actAs(client, "authenticated", admin);
      const noReason = await expectDbError(client, "select public.admin_set_conversation_lock($1, true)", [
        conversationId,
      ]);
      expect(noReason.message).toBe("reason_required");
      await client.query("select public.admin_set_conversation_lock($1, true, 'إساءة')", [conversationId]);
      await actAs(client, "authenticated", s.parentId);
      const locked = await expectDbError(client, "select public.send_message($1, 'مرحبا')", [conversationId]);
      expect(locked.message).toBe("conversation_locked");

      await actAsSystem(client);
      const audit = await client.query<{ action: string }>(
        "select action from public.audit_logs where entity_id in ($1, $2) order by id",
        [messageId, conversationId],
      );
      expect(audit.rows.map((r) => r.action)).toEqual(["message.approved", "conversation.locked"]);
    });
  });

  it("notifies parents and instructors about booking decisions", async () => {
    await inRollbackTransaction(client, async () => {
      const s = await setup(client);
      const bookingId = await confirmedBooking(client, s);
      expect((await notificationsOf(client, s.instructorId)).map((n) => n.type)).toEqual([
        "booking.requested",
      ]);
      const parent = await notificationsOf(client, s.parentId);
      expect(parent.map((n) => n.type)).toEqual(["booking.confirmed"]);
      expect(parent[0]).toMatchObject({
        link_path: `/account/bookings/${bookingId}`,
        data: { child_name: "سلمى", course_title: "دورة سباحة للمبتدئين" },
      });

      await actAs(client, "authenticated", s.instructorId);
      await client.query("select public.cancel_booking($1, 'ألغيت الدورة', null)", [bookingId]);
      expect((await notificationsOf(client, s.parentId)).map((n) => n.type)).toEqual([
        "booking.confirmed",
        "booking.canceled",
      ]);
      // The instructor canceled it themselves: no notification to them.
      expect((await notificationsOf(client, s.instructorId)).map((n) => n.type)).toEqual([
        "booking.requested",
      ]);
    });
  });

  it("accepts reviews after the course started, keeps rating caches and handles replies and reports", async () => {
    await inRollbackTransaction(client, async () => {
      const s = await setup(client);
      const admin = await createUser(client, "admin");
      const bookingId = await confirmedBooking(client, s);

      await actAs(client, "authenticated", s.parentId);
      const early = await expectDbError(client, "select public.submit_review($1, 5, 'ممتاز')", [bookingId]);
      expect(early.message).toBe("review_not_allowed");

      await actAsSystem(client);
      await client.query("update public.courses set start_date = current_date - 3 where id = $1", [
        s.courseId,
      ]);
      await actAs(client, "authenticated", s.parentId);
      const bad = await expectDbError(client, "select public.submit_review($1, 6, null)", [bookingId]);
      expect(bad.message).toBe("invalid_rating");
      const { rows } = await client.query<{ id: string }>(
        "select public.submit_review($1, 4, 'جيد جدًا') as id",
        [bookingId],
      );
      const reviewId = rows[0]!.id;
      // Editing keeps one review per parent and course.
      const edited = await client.query<{ id: string }>("select public.submit_review($1, 2, null) as id", [
        bookingId,
      ]);
      expect(edited.rows[0]!.id).toBe(reviewId);

      const cache = async () => {
        await actAsSystem(client);
        const c = await client.query(
          "select rating_average::float as avg, rating_count from public.courses where id = $1",
          [s.courseId],
        );
        const p = await client.query(
          "select rating_average::float as avg, rating_count from public.instructor_profiles where user_id = $1",
          [s.instructorId],
        );
        return { course: c.rows[0], instructor: p.rows[0] };
      };
      expect(await cache()).toEqual({
        course: { avg: 2, rating_count: 1 },
        instructor: { avg: 2, rating_count: 1 },
      });
      expect((await notificationsOf(client, s.instructorId)).map((n) => n.type)).toContain("review.received");

      // Only the course's instructor replies or reports.
      const other = await createUser(client, "instructor");
      await actAs(client, "authenticated", other);
      const notTheirs = await expectDbError(client, "select public.reply_to_review($1, 'شكرًا')", [reviewId]);
      expect(notTheirs.code).toBe("P0002");
      await actAs(client, "authenticated", s.instructorId);
      await client.query("select public.reply_to_review($1, 'شكرًا على ملاحظتك')", [reviewId]);
      expect((await notificationsOf(client, s.parentId)).map((n) => n.type)).toContain("review.replied");
      await actAs(client, "authenticated", s.instructorId);
      await client.query("select public.report_review($1, 'التقييم لا يخص دورتي')", [reviewId]);

      await actAs(client, "authenticated", admin);
      await client.query("select public.admin_moderate_review($1, 'hide', 'محتوى غير مناسب')", [reviewId]);
      expect(await cache()).toEqual({
        course: { avg: 0, rating_count: 0 },
        instructor: { avg: 0, rating_count: 0 },
      });
      await actAs(client, "authenticated", s.parentId);
      const hiddenEdit = await expectDbError(client, "select public.submit_review($1, 5, null)", [bookingId]);
      expect(hiddenEdit.message).toBe("review_hidden");

      await actAs(client, "authenticated", admin);
      await client.query("select public.admin_moderate_review($1, 'publish')", [reviewId]);
      const notReported = await expectDbError(client, "select public.admin_moderate_review($1, 'dismiss')", [
        reviewId,
      ]);
      expect(notReported.message).toBe("invalid_transition:not_reported");
      expect((await cache()).course).toEqual({ avg: 2, rating_count: 1 });
    });
  });

  it("sends trial and unanswered-message reminders once", async () => {
    await inRollbackTransaction(client, async () => {
      const s = await setup(client);
      await actAsSystem(client);
      await client.query(
        "update public.instructor_subscriptions set trial_ends_at = now() + interval '5 days' where id = $1",
        [s.subscriptionId],
      );
      await actAs(client, "authenticated", s.parentId);
      const { rows } = await client.query<{ id: string }>(
        "select public.start_conversation($1, null, 'سؤال') as id",
        [s.instructorId],
      );
      await actAsSystem(client);
      await client.query(
        "update public.messages set created_at = now() - interval '30 hours' where conversation_id = $1",
        [rows[0]!.id],
      );

      const run = async () =>
        (await client.query<{ r: Record<string, number> }>("select public.run_notification_jobs() as r"))
          .rows[0]!.r;
      const first = await run();
      expect(first.trial_reminders).toBeGreaterThanOrEqual(1);
      expect(first.reply_reminders).toBeGreaterThanOrEqual(1);
      const mine = (await notificationsOf(client, s.instructorId)).filter((n) =>
        ["trial.ending", "message.reminder"].includes(n.type),
      );
      expect(mine.map((n) => n.type).sort()).toEqual(["message.reminder", "trial.ending"]);
      expect(mine.find((n) => n.type === "trial.ending")!.data).toMatchObject({ days: 7 });

      await run();
      const again = (await notificationsOf(client, s.instructorId)).filter((n) =>
        ["trial.ending", "message.reminder"].includes(n.type),
      );
      expect(again).toHaveLength(2);

      await actAs(client, "authenticated", s.instructorId);
      const forbidden = await expectDbError(client, "select public.run_notification_jobs()");
      expect(forbidden.code).toBe("42501");
    });
  });
});
