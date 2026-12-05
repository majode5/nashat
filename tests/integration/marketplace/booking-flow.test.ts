/**
 * Stage 5 repositories against the embedded database (same migrations and
 * demo seed as production): a parent books and pays through the simulated
 * provider's signed notification, then the instructor cancels with a partial
 * refund. Every step runs in the scope the real services use.
 */
import { randomUUID } from "node:crypto";
import { bookingsRepository as bookings, mapBookingError } from "@/features/bookings/server";
import { createSimulatedProvider, paymentsRepository as payments } from "@/features/payments/server";
import type { DbExecutor } from "@/lib/db/types";
import { asScope, demoId } from "../support/embedded-db";

const COURSE = demoId(1001); // سباحة للمبتدئين: ages 5–8, ₪650, deposit ₪130, cash allowed
const as = <T>(n: number, fn: (tx: DbExecutor) => Promise<T>) =>
  asScope<T>({ kind: "user", userId: demoId(n) }, fn);
const asSystem = <T>(fn: (tx: DbExecutor) => Promise<T>) => asScope<T>({ kind: "system" }, fn);
const provider = createSimulatedProvider("s".repeat(32));

/** Resolves to the mapped error, or null if the call succeeded. */
const failure = (promise: Promise<unknown>) => promise.then(() => null, mapBookingError);

describe("booking flow (embedded database)", () => {
  it("offers all three payment options on the demo course", async () => {
    const availability = await as(206, (tx) => bookings.getAvailability(tx, COURSE));
    expect(availability).toMatchObject({ available: true, priceAgorot: 65000, depositAgorot: 13000 });
    expect(availability.options).toEqual(["full_online", "deposit_online", "cash"]);
  });

  it("books, pays via a verified notification, and confirms", async () => {
    const key = randomUUID();
    const input = {
      courseId: COURSE,
      childId: demoId(310),
      option: "full_online" as const,
      notes: null,
      idempotencyKey: key,
    };
    const bookingId = await as(206, (tx) => bookings.createBooking(tx, input));
    // Same idempotency key → same booking (double submit).
    expect(await as(206, (tx) => bookings.createBooking(tx, input))).toBe(bookingId);

    const started = await as(206, (tx) => payments.startOnlinePayment(tx, bookingId, "card", provider.key));
    expect(started).toMatchObject({ amountAgorot: 65000, kind: "full" });
    const checkout = await provider.createCheckout({
      paymentId: started.paymentId,
      amountAgorot: started.amountAgorot,
      method: "card",
      description: "test",
      returnPath: `/account/bookings/${bookingId}`,
    });
    await as(206, (tx) => payments.attachReference(tx, started.paymentId, checkout.providerReference));

    const { body, signature } = provider.simulateNotification(checkout.providerReference, "success");
    const notification = provider.verifyNotification(body, signature);
    const result = await asSystem((tx) =>
      payments.applyPaymentResult(tx, provider.key, notification.reference, true, null),
    );
    expect(result).toEqual({ paymentId: started.paymentId, bookingId, outcome: "confirmed" });
    // A replayed notification changes nothing.
    const replay = await asSystem((tx) =>
      payments.applyPaymentResult(tx, provider.key, notification.reference, true, null),
    );
    expect(replay.outcome).toBe("already_processed");

    const [mine] = await as(206, (tx) => bookings.listParentBookings(tx, 30, bookingId));
    expect(mine).toMatchObject({ status: "confirmed", paymentStatus: "paid", paidOnlineAgorot: 65000 });

    // The instructor sees it and cancels with a partial refund (₪100).
    const [seen] = await as(101, (tx) => bookings.listInstructorBookings(tx, demoId(101), { bookingId }));
    expect(seen).toMatchObject({ childName: "زين", status: "confirmed" });

    const tooMuch = await failure(as(101, (tx) => bookings.cancelBooking(tx, bookingId, null, 70000)));
    expect(tooMuch?.details).toMatchObject({ fieldErrors: { refund: expect.stringContaining("650") } });

    const refundId = await as(101, (tx) => bookings.cancelBooking(tx, bookingId, "مرض", 10000));
    expect(refundId).toBeTruthy();
    const pendingRefund = await asSystem((tx) => payments.findProcessingRefund(tx, refundId!));
    expect(pendingRefund).toMatchObject({ amountAgorot: 10000, provider: "simulated" });
    const refunded = await provider.refund({
      refundId: refundId!,
      amountAgorot: 10000,
      paymentReference: pendingRefund!.paymentReference!,
    });
    expect(refunded.status).toBe("succeeded");
    if (refunded.status !== "succeeded") return;
    await asSystem((tx) =>
      payments.completeRefund(tx, refundId!, { succeeded: true, reference: refunded.providerReference }),
    );

    const [after] = await as(206, (tx) => bookings.listParentBookings(tx, 30, bookingId));
    expect(after).toMatchObject({ status: "canceled", paymentStatus: "partially_refunded" });
  });

  it("maps rule violations to Arabic field errors", async () => {
    // Salma (born 2016) is too old for a 5–8 course.
    const tooOld = await failure(
      as(201, (tx) =>
        bookings.createBooking(tx, {
          courseId: COURSE,
          childId: demoId(302),
          option: "cash",
          notes: null,
          idempotencyKey: randomUUID(),
        }),
      ),
    );
    expect(tooOld?.code).toBe("BUSINESS_RULE_VIOLATION");
    expect(tooOld?.details).toMatchObject({ fieldErrors: { childId: expect.any(String) } });

    // Adam is already booked on this course.
    const twice = await failure(
      as(201, (tx) =>
        bookings.createBooking(tx, {
          courseId: COURSE,
          childId: demoId(301),
          option: "cash",
          notes: null,
          idempotencyKey: randomUUID(),
        }),
      ),
    );
    expect(twice?.details).toMatchObject({ fieldErrors: { childId: expect.any(String) } });

    // Instructors can't book.
    const instructor = await failure(
      as(101, (tx) =>
        bookings.createBooking(tx, {
          courseId: COURSE,
          childId: demoId(301),
          option: "cash",
          notes: null,
          idempotencyKey: randomUUID(),
        }),
      ),
    );
    expect(instructor?.code).toBe("BUSINESS_RULE_VIOLATION");
  });

  it("refuses payment results from anyone but the system", async () => {
    const forged = await failure(
      as(206, (tx) => payments.applyPaymentResult(tx, "simulated", "sim_x", true, null)),
    );
    expect(forged?.code).toBe("FORBIDDEN");
  });

  it("lets the instructor confirm a cash booking and record the money", async () => {
    const pending = await as(101, (tx) =>
      bookings.listInstructorBookings(tx, demoId(101), { courseId: COURSE }),
    );
    const cash = pending.find((b) => b.status === "pending" && b.paymentOption === "cash")!;
    expect(cash.childName).toBe("ليان");
    await as(101, (tx) => bookings.confirmBooking(tx, cash.id));
    await as(101, (tx) => bookings.recordOfflinePayment(tx, cash.id));
    const [done] = await as(101, (tx) =>
      bookings.listInstructorBookings(tx, demoId(101), { bookingId: cash.id }),
    );
    expect(done).toMatchObject({ status: "confirmed", paymentStatus: "paid" });
    // A parent can't confirm bookings.
    const other = await failure(as(203, (tx) => bookings.confirmBooking(tx, cash.id)));
    expect(other).not.toBeNull();
  });
});
