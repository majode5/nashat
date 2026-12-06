/**
 * Stage 7 repositories against the embedded database (same migrations and
 * demo seed as production): conversations, held messages, notifications and
 * reviews, in the scopes the real services use.
 */
import { mapMessagingError, messagingRepository as messaging } from "@/features/messaging/server";
import { notificationsRepository as notifications } from "@/features/notifications/server";
import { mapReviewError, reviewsRepository as reviews } from "@/features/reviews/server";
import type { DbExecutor } from "@/lib/db/types";
import { asScope, demoId } from "../support/embedded-db";

const as = <T>(n: number, fn: (tx: DbExecutor) => Promise<T>) =>
  asScope<T>({ kind: "user", userId: demoId(n) }, fn);
const failure = (promise: Promise<unknown>, map: (error: unknown) => unknown) =>
  promise.then(
    () => null,
    (error) => map(error) as { code: string; details?: unknown } | null,
  );

describe("communication (embedded database)", () => {
  it("lists a parent's conversations and opens one (marking it read)", async () => {
    const list = await as(206, (tx) => messaging.listConversations(tx, demoId(206)));
    expect(list.map((c) => c.id)).toContain(demoId(5001));

    const thread = await as(206, (tx) => messaging.getThread(tx, demoId(5001), demoId(206)));
    expect(thread).toMatchObject({ role: "parent", otherName: expect.any(String) });
    expect(thread!.messages.length).toBeGreaterThanOrEqual(3);

    // Not a participant: nothing (RLS + participant filter).
    expect(await as(201, (tx) => messaging.getThread(tx, demoId(5001), demoId(201)))).toBeNull();
  });

  it("never shows a held message to its recipient", async () => {
    const parentView = await as(203, (tx) => messaging.getThread(tx, demoId(5003), demoId(203)));
    expect(parentView!.messages.some((m) => m.body.includes("050-765-4321"))).toBe(false);
    const senderView = await as(101, (tx) => messaging.getThread(tx, demoId(5003), demoId(101)));
    expect(senderView!.messages.find((m) => m.body.includes("050-765-4321"))).toMatchObject({
      status: "flagged",
      mine: true,
    });
    const held = await as(100, (tx) => messaging.listHeldMessages(tx));
    expect(held.map((m) => m.id)).toContain(demoId(6006));
  });

  it("starts a conversation, sends, and maps the business errors", async () => {
    const id = await as(205, (tx) =>
      messaging.startConversation(tx, demoId(101), demoId(1001), "هل يوجد مكان لطفل عمره 7؟"),
    );
    const sent = await as(101, (tx) => messaging.sendMessage(tx, id, "نعم، أهلًا وسهلًا."));
    expect(sent.status).toBe("visible");

    const empty = await failure(
      as(205, (tx) => messaging.sendMessage(tx, id, "   ")),
      mapMessagingError,
    );
    expect(empty?.details).toMatchObject({ fieldErrors: { body: expect.any(String) } });
    const notParent = await failure(
      as(102, (tx) => messaging.startConversation(tx, demoId(101), null, "مرحبا")),
      mapMessagingError,
    );
    expect(notParent?.code).toBe("FORBIDDEN");

    // The recipient is notified once (instructor got the parent's question).
    const inbox = await as(101, (tx) => notifications.listNotifications(tx));
    expect(inbox.some((n) => n.type === "message.received" && n.data.conversation_id === id)).toBe(true);
  });

  it("locks a conversation (admin) and refuses new messages", async () => {
    await as(100, (tx) => messaging.setConversationLock(tx, demoId(5002), true, "مراجعة"));
    const locked = await failure(
      as(201, (tx) => messaging.sendMessage(tx, demoId(5002), "مرحبا؟")),
      mapMessagingError,
    );
    expect(locked?.code).toBe("BUSINESS_RULE_VIOLATION");
    await as(100, (tx) => messaging.setConversationLock(tx, demoId(5002), false, null));
    await as(201, (tx) => messaging.sendMessage(tx, demoId(5002), "مرحبا؟"));
  });

  it("marks notifications read", async () => {
    const before = await as(206, (tx) => notifications.countUnread(tx));
    expect(before).toBeGreaterThan(0);
    const [first] = await as(206, (tx) => notifications.listNotifications(tx));
    expect(await as(206, (tx) => notifications.getNotificationLink(tx, first!.id))).toBeDefined();
    // Someone else's notification is invisible.
    expect(await as(201, (tx) => notifications.getNotificationLink(tx, first!.id))).toBeUndefined();
    await as(206, (tx) => notifications.markRead(tx, null));
    expect(await as(206, (tx) => notifications.countUnread(tx))).toBe(0);
  });

  it("lets a parent review a finished course, the instructor reply and report, and an admin hide it", async () => {
    const booking = demoId(7001);
    const state = await as(206, (tx) => reviews.getBookingReviewState(tx, booking));
    expect(state).toEqual({ canReview: true, review: null });

    const invalid = await failure(
      as(206, (tx) => reviews.submitReview(tx, booking, 9, "")),
      mapReviewError,
    );
    expect(invalid?.details).toMatchObject({ fieldErrors: { rating: expect.any(String) } });

    const reviewId = await as(206, (tx) => reviews.submitReview(tx, booking, 4, "ممتاز"));
    const mine = await as(101, (tx) => reviews.listInstructorReviews(tx));
    const review = mine.find((r) => r.id === reviewId)!;
    expect(review).toMatchObject({
      rating: 4,
      status: "published",
      reviewerName: expect.stringMatching(/\.$/),
    });

    await as(101, (tx) => reviews.replyToReview(tx, reviewId, "شكرًا لكم"));
    await as(101, (tx) => reviews.reportReview(tx, reviewId, "سبب تجريبي"));
    const reported = await as(100, (tx) =>
      reviews.listAdminReviews(tx, "reported", { limit: 50, offset: 0 }),
    );
    expect(reported.reviews.map((r) => r.id)).toContain(reviewId);

    const noReason = await failure(
      as(100, (tx) => reviews.moderateReview(tx, reviewId, "hide", null)),
      mapReviewError,
    );
    expect(noReason?.details).toMatchObject({ fieldErrors: { reason: expect.any(String) } });
    await as(100, (tx) => reviews.moderateReview(tx, reviewId, "hide", "غير مناسب"));
    const after = await as(206, (tx) => reviews.getBookingReviewState(tx, booking));
    expect(after.review).toMatchObject({ status: "hidden", moderationReason: "غير مناسب" });
    const edit = await failure(
      as(206, (tx) => reviews.submitReview(tx, booking, 5, "")),
      mapReviewError,
    );
    expect(edit?.code).toBe("BUSINESS_RULE_VIOLATION");
  });
});
