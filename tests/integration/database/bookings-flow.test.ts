/**
 * Stage 5 database rules: availability, booking creation, seats, online
 * payments (success, failure, expiry), cash, deposits, cancellations with
 * refunds, commissions and the financial ledger.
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
}

/** An instructor with a running trial + booking add-on and a bookable course. */
async function bookableCourse(
  client: Client,
  options: { capacity?: number; addon?: boolean; bookingEnabled?: boolean } = {},
): Promise<Setup> {
  const instructorId = await createUser(client, "instructor");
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
  const courseId = await createCompleteCourse(client, instructorId, {
    capacity: options.capacity ?? 5,
    price: 50000,
  });
  await client.query(
    "update public.courses set booking_enabled = $2, allow_cash_payment = true, deposit_agorot = 10000 where id = $1",
    [courseId, options.bookingEnabled ?? true],
  );
  const { parentId, childId } = await parentWithChild(client);
  return { instructorId, parentId, childId, courseId };
}

async function parentWithChild(client: Client, age = 8): Promise<{ parentId: string; childId: string }> {
  const parentId = await createUser(client, "parent", "ولي أمر");
  await client.query("update public.users set phone = '+972501234567' where id = $1", [parentId]);
  const childId = await addChild(client, parentId, age);
  return { parentId, childId };
}

async function addChild(client: Client, parentId: string, age: number): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    `insert into public.children (parent_id, first_name, birth_date)
     values ($1, 'سلمى', (current_date - make_interval(years => $2) - interval '30 days')::date) returning id`,
    [parentId, age],
  );
  return rows[0]!.id;
}

async function book(
  client: Client,
  s: { parentId: string; childId: string; courseId: string },
  option = "full_online",
  key: string | null = null,
): Promise<string> {
  await actAs(client, "authenticated", s.parentId);
  const { rows } = await client.query<{ id: string }>(
    "select public.create_booking($1, $2, $3, 'ملاحظة', $4) as id",
    [s.courseId, s.childId, option, key],
  );
  await actAsSystem(client);
  return rows[0]!.id;
}

/** Starts an online payment as the parent and gives it a provider reference. */
async function startPayment(client: Client, parentId: string, bookingId: string): Promise<string> {
  await actAs(client, "authenticated", parentId);
  const { rows } = await client.query<{ payment_id: string }>(
    "select payment_id from public.start_online_payment($1, 'card', 'simulated')",
    [bookingId],
  );
  const paymentId = rows[0]!.payment_id;
  await client.query("select public.attach_payment_reference($1, $2)", [paymentId, `sim_${paymentId}`]);
  await actAsSystem(client);
  return paymentId;
}

async function paymentResult(client: Client, paymentId: string, succeeded: boolean): Promise<string> {
  const { rows } = await client.query<{ result: { outcome: string } }>(
    "select public.apply_payment_result('simulated', $1, $2, $3) as result",
    [`sim_${paymentId}`, succeeded, succeeded ? null : "card_declined"],
  );
  return rows[0]!.result.outcome;
}

async function bookingRow(client: Client, id: string) {
  const { rows } = await client.query<{
    status: string;
    payment_status: string;
    commission_agorot: number;
    amount_online_agorot: number;
    amount_offline_agorot: number;
    cancel_reason: string | null;
  }>("select * from public.bookings where id = $1", [id]);
  return rows[0]!;
}

async function seats(client: Client, courseId: string): Promise<number> {
  const { rows } = await client.query<{ reserved_seats: number }>(
    "select reserved_seats from public.courses where id = $1",
    [courseId],
  );
  return rows[0]!.reserved_seats;
}

async function commissionStatus(client: Client, bookingId: string): Promise<string> {
  const { rows } = await client.query<{ status: string }>(
    "select status from public.commissions where booking_id = $1",
    [bookingId],
  );
  return rows[0]!.status;
}

async function ledger(client: Client, bookingId: string): Promise<Record<string, number>> {
  const { rows } = await client.query<{ entry_type: string; total: number }>(
    `select entry_type, sum(amount_agorot)::int as total from public.financial_ledger_entries
     where booking_id = $1 group by entry_type`,
    [bookingId],
  );
  return Object.fromEntries(rows.map((row) => [row.entry_type, row.total]));
}

async function as<T>(client: Client, userId: string, fn: () => Promise<T>): Promise<T> {
  await actAs(client, "authenticated", userId);
  try {
    return await fn();
  } finally {
    await actAsSystem(client);
  }
}

describe.skipIf(!TEST_DATABASE_URL)("bookings and payments rules", () => {
  let client: Client;

  beforeAll(async () => {
    client = await connect();
  });
  afterAll(async () => {
    await client?.end();
  });

  it("reports why a course cannot be booked, and the options when it can", async () => {
    await inRollbackTransaction(client, async () => {
      const options = async (courseId: string) => {
        await actAs(client, "anon");
        const { rows } = await client.query<{ o: { available: boolean; reason: string; options: string[] } }>(
          "select public.course_booking_options($1) as o",
          [courseId],
        );
        await actAsSystem(client);
        return rows[0]!.o;
      };
      const open = await bookableCourse(client);
      expect(await options(open.courseId)).toMatchObject({
        available: true,
        reason: null,
        options: ["full_online", "deposit_online", "cash"],
      });
      expect((await options((await bookableCourse(client, { bookingEnabled: false })).courseId)).reason).toBe(
        "disabled",
      );
      expect((await options((await bookableCourse(client, { addon: false })).courseId)).reason).toBe(
        "addon_inactive",
      );
      await client.query("update public.courses set status = 'draft' where id = $1", [open.courseId]);
      expect((await options(open.courseId)).reason).toBe("not_listed");
    });
  });

  it("books with a price and commission snapshot, holds a seat and is idempotent", async () => {
    await inRollbackTransaction(client, async () => {
      const s = await bookableCourse(client);
      const id = await book(client, s, "full_online", "key-1");
      expect(await book(client, s, "full_online", "key-1")).toBe(id);
      expect(await bookingRow(client, id)).toMatchObject({
        status: "pending",
        payment_status: "unpaid",
        commission_agorot: 5000,
        amount_online_agorot: 50000,
        amount_offline_agorot: 0,
      });
      expect(await seats(client, s.courseId)).toBe(1);
      expect(await commissionStatus(client, id)).toBe("pending");

      await actAs(client, "authenticated", s.parentId);
      const again = await expectDbError(client, "select public.create_booking($1, $2, 'cash', null, null)", [
        s.courseId,
        s.childId,
      ]);
      expect(again.message).toBe("already_booked");
    });
  });

  it("refuses bookings that break the rules", async () => {
    await inRollbackTransaction(client, async () => {
      const s = await bookableCourse(client);
      const tooYoung = await addChild(client, s.parentId, 3);
      const stranger = await parentWithChild(client);
      await actAs(client, "authenticated", s.parentId);
      const call = "select public.create_booking($1, $2, $3, null, null)";
      expect((await expectDbError(client, call, [s.courseId, tooYoung, "cash"])).message).toBe(
        "child_age_mismatch",
      );
      expect((await expectDbError(client, call, [s.courseId, stranger.childId, "cash"])).code).toBe("P0002");

      await actAsSystem(client);
      await client.query("update public.courses set allow_cash_payment = false where id = $1", [s.courseId]);
      await client.query("update public.users set phone = null where id = $1", [s.parentId]);
      await actAs(client, "authenticated", s.parentId);
      expect((await expectDbError(client, call, [s.courseId, s.childId, "cash"])).message).toBe(
        "phone_required",
      );

      await actAsSystem(client);
      await client.query("update public.users set phone = '+972501234567' where id = $1", [s.parentId]);
      await actAs(client, "authenticated", s.parentId);
      expect((await expectDbError(client, call, [s.courseId, s.childId, "cash"])).message).toBe(
        "payment_option_unavailable",
      );

      await actAs(client, "authenticated", s.instructorId);
      expect((await expectDbError(client, call, [s.courseId, s.childId, "full_online"])).message).toBe(
        "parent_required",
      );

      // No direct writes: bookings are created only through create_booking().
      await actAs(client, "authenticated", s.parentId);
      const direct = await expectDbError(
        client,
        `insert into public.bookings (course_id, parent_id, child_id, payment_option, course_price_agorot,
           commission_rate_bps, commission_agorot, amount_online_agorot, amount_offline_agorot)
         values ($1, $2, $3, 'cash', 100, 0, 0, 0, 100)`,
        [s.courseId, s.parentId, s.childId],
      );
      expect(direct.code).toBe("42501");
    });
  });

  it("never sells more seats than the capacity", async () => {
    await inRollbackTransaction(client, async () => {
      const s = await bookableCourse(client, { capacity: 1 });
      await book(client, s, "cash");
      const { rows } = await client.query<{ status: string }>(
        "select status from public.courses where id = $1",
        [s.courseId],
      );
      expect(rows[0]!.status).toBe("full");
      const other = await parentWithChild(client);
      await actAs(client, "authenticated", other.parentId);
      const error = await expectDbError(client, "select public.create_booking($1, $2, 'cash', null, null)", [
        s.courseId,
        other.childId,
      ]);
      expect(error.message).toBe("booking_unavailable:full");
    });
  });

  it("confirms a booking when the online payment succeeds and records the ledger", async () => {
    await inRollbackTransaction(client, async () => {
      const s = await bookableCourse(client);
      const id = await book(client, s);

      const failed = await startPayment(client, s.parentId, id);
      expect(await paymentResult(client, failed, false)).toBe("failed");
      expect((await bookingRow(client, id)).payment_status).toBe("unpaid");

      const paymentId = await startPayment(client, s.parentId, id);
      expect(await paymentResult(client, paymentId, true)).toBe("confirmed");
      expect(await paymentResult(client, paymentId, true)).toBe("already_processed");
      expect(await bookingRow(client, id)).toMatchObject({ status: "confirmed", payment_status: "paid" });
      expect(await commissionStatus(client, id)).toBe("earned");
      expect(await ledger(client, id)).toEqual({ online_payment: 50000, commission: -5000 });

      // Only the system can record a provider's verdict.
      await actAs(client, "authenticated", s.parentId);
      const forged = await expectDbError(
        client,
        "select public.apply_payment_result('simulated', 'x', true)",
      );
      expect(forged.code).toBe("42501");
    });
  });

  it("releases unpaid holds and refunds a payment that arrives too late", async () => {
    await inRollbackTransaction(client, async () => {
      const s = await bookableCourse(client);
      const id = await book(client, s);
      const paymentId = await startPayment(client, s.parentId, id);
      await client.query(
        "update public.bookings set created_at = now() - interval '31 minutes' where id = $1",
        [id],
      );

      const { rows } = await client.query<{ released: number }>(
        "select public.release_expired_booking_holds(null) as released",
      );
      expect(rows[0]!.released).toBeGreaterThanOrEqual(1);
      expect(await bookingRow(client, id)).toMatchObject({
        status: "canceled",
        cancel_reason: "payment_expired",
      });
      expect(await seats(client, s.courseId)).toBe(0);
      expect(await commissionStatus(client, id)).toBe("reversed");

      expect(await paymentResult(client, paymentId, true)).toBe("refund_required");
      const { rows: refund } = await client.query<{ id: string }>(
        "select public.open_system_refund($1) as id",
        [paymentId],
      );
      await client.query("select public.complete_refund($1, true, 'sim_refund')", [refund[0]!.id]);
      expect((await bookingRow(client, id)).payment_status).toBe("refunded");
      expect(await ledger(client, id)).toEqual({ online_payment: 50000, refund: -50000 });
    });
  });

  it("lets the instructor confirm cash bookings and record money received", async () => {
    await inRollbackTransaction(client, async () => {
      const s = await bookableCourse(client);
      const cash = await book(client, s, "cash");
      const other = await createUser(client, "instructor");

      await actAs(client, "authenticated", other);
      expect((await expectDbError(client, "select public.confirm_booking($1)", [cash])).code).toBe("P0002");
      await actAs(client, "authenticated", s.parentId);
      expect((await expectDbError(client, "select public.confirm_booking($1)", [cash])).code).toBe("P0002");

      await as(client, s.instructorId, () => client.query("select public.confirm_booking($1)", [cash]));
      expect(await bookingRow(client, cash)).toMatchObject({ status: "confirmed", payment_status: "unpaid" });
      expect(await ledger(client, cash)).toEqual({ commission: -5000 });
      await as(client, s.instructorId, () =>
        client.query("select public.record_offline_payment($1)", [cash]),
      );
      expect((await bookingRow(client, cash)).payment_status).toBe("paid");

      // Deposit online, balance in cash.
      const second = await addChild(client, s.parentId, 7);
      const deposit = await book(client, { ...s, childId: second }, "deposit_online");
      expect(await bookingRow(client, deposit)).toMatchObject({
        amount_online_agorot: 10000,
        amount_offline_agorot: 40000,
      });
      const paymentId = await startPayment(client, s.parentId, deposit);
      expect(await paymentResult(client, paymentId, true)).toBe("confirmed");
      expect((await bookingRow(client, deposit)).payment_status).toBe("deposit_paid");
      await as(client, s.instructorId, () =>
        client.query("select public.record_offline_payment($1)", [deposit]),
      );
      expect((await bookingRow(client, deposit)).payment_status).toBe("paid");
      expect(await ledger(client, deposit)).toEqual({ online_payment: 10000, commission: -5000 });
    });
  });

  it("cancels with a chosen refund and reverses the commission", async () => {
    await inRollbackTransaction(client, async () => {
      const s = await bookableCourse(client);
      const id = await book(client, s);
      const paymentId = await startPayment(client, s.parentId, id);
      await paymentResult(client, paymentId, true);

      // The parent can't cancel a confirmed booking.
      await actAs(client, "authenticated", s.parentId);
      const parent = await expectDbError(client, "select public.cancel_booking($1, null)", [id]);
      expect(parent.message).toBe("invalid_booking_transition:confirmed");

      await actAs(client, "authenticated", s.instructorId);
      const tooMuch = await expectDbError(client, "select public.cancel_booking($1, 'x', 60000)", [id]);
      expect(tooMuch.message).toBe("invalid_refund_amount:50000");
      const { rows } = await client.query<{ refund: string }>(
        "select public.cancel_booking($1, 'تم إلغاء الدورة', 20000) as refund",
        [id],
      );
      await actAsSystem(client);
      await client.query("select public.complete_refund($1, true, 'sim_r1')", [rows[0]!.refund]);

      expect(await bookingRow(client, id)).toMatchObject({
        status: "canceled",
        payment_status: "partially_refunded",
      });
      expect(await seats(client, s.courseId)).toBe(0);
      expect(await commissionStatus(client, id)).toBe("reversed");
      expect(await ledger(client, id)).toEqual({
        online_payment: 50000,
        commission: -5000,
        commission_reversal: 5000,
        refund: -20000,
      });

      // A parent may cancel their own pending booking.
      const pending = await book(client, s, "cash");
      await as(client, s.parentId, () => client.query("select public.cancel_booking($1, null)", [pending]));
      expect((await bookingRow(client, pending)).status).toBe("canceled");
    });
  });

  it("completes bookings of ended courses and cancels unconfirmed ones", async () => {
    await inRollbackTransaction(client, async () => {
      const s = await bookableCourse(client);
      const confirmed = await book(client, s, "cash");
      await as(client, s.instructorId, () => client.query("select public.confirm_booking($1)", [confirmed]));
      const second = await addChild(client, s.parentId, 9);
      const pending = await book(client, { ...s, childId: second }, "cash");

      await client.query(
        "update public.courses set start_date = current_date - 30, end_date = current_date - 1 where id = $1",
        [s.courseId],
      );
      await client.query("select public.run_maintenance()");
      expect((await bookingRow(client, confirmed)).status).toBe("completed");
      expect(await bookingRow(client, pending)).toMatchObject({
        status: "canceled",
        cancel_reason: "course_ended",
      });
      const { rows } = await client.query<{ status: string }>(
        "select status from public.courses where id = $1",
        [s.courseId],
      );
      expect(rows[0]!.status).toBe("completed");
    });
  });
});
