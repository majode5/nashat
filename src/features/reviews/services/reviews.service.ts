import "server-only";
import { requireUser } from "@/features/authentication/server";
import { getMessages } from "@/i18n";
import { shouldShowDemoData, withPublicScope, withScope, type DbExecutor } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { consumeRateLimit, type RateLimitRule } from "@/lib/rate-limit";
import * as repository from "../repositories/reviews.repository";
import { getRatingSummary, listPublicReviews, type ReviewTarget } from "../repositories/reviews.repository";
import type {
  AdminReview,
  AdminReviewTab,
  BookingReviewState,
  InstructorReview,
  PublicReview,
  RatingSummary,
} from "../types";
import type {
  ModerateReviewInput,
  ReplyReviewInput,
  ReportReviewInput,
  SubmitReviewInput,
} from "../validators/reviewing";

export interface ReviewsOverview {
  summary: RatingSummary;
  reviews: PublicReview[];
}

export function getReviewsOverview(target: ReviewTarget, limit = 10): Promise<ReviewsOverview> {
  const includeDemo = shouldShowDemoData();
  return withPublicScope(async (tx) => ({
    summary: await getRatingSummary(tx, target, { includeDemo }),
    reviews: await listPublicReviews(tx, target, { includeDemo, limit }),
  }));
}

// --- Writing and moderating reviews (Stage 7) ----------------------------------------

const t = getMessages().reviewing.errors;
const admin = getMessages().admin.common;

export const REVIEW_RATE_LIMIT: RateLimitRule = { name: "review:user", limit: 20, windowSeconds: 60 * 60 };

export function mapReviewError(error: unknown): AppError | null {
  const { code, message = "" } = (error ?? {}) as { code?: string; message?: string };
  const fail = (userMessage: string, field?: string) =>
    new AppError("BUSINESS_RULE_VIOLATION", message || "Review rule violation", {
      userMessage,
      details: field ? { fieldErrors: { [field]: userMessage } } : undefined,
      cause: error,
    });
  if (code === "42501") return new AppError("FORBIDDEN", message, { userMessage: admin.notAllowed });
  if (code === "P0002") return new AppError("NOT_FOUND", message, { userMessage: t.notFound });
  if (code !== "P0001") return null;
  if (message.startsWith("invalid_transition")) return fail(admin.invalidTransition);
  const known: Record<string, [string, string?]> = {
    review_not_allowed: [t.notAllowed],
    review_hidden: [t.hidden],
    invalid_rating: [t.rating, "rating"],
    comment_too_long: [t.commentTooLong, "comment"],
    reply_too_long: [t.commentTooLong, "reply"],
    reason_required: [admin.reasonRequired, "reason"],
    unknown_action: [admin.generic],
  };
  const hit = known[message];
  return hit ? fail(hit[0], hit[1]) : null;
}

async function asUser<T>(userId: string, fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
  try {
    return await withScope({ kind: "user", userId }, fn);
  } catch (error) {
    throw mapReviewError(error) ?? error;
  }
}

/** The parent's review state for one of their bookings. */
export async function getMyBookingReview(bookingId: string): Promise<BookingReviewState> {
  const user = await requireUser({ roles: ["parent"], next: `/account/bookings/${bookingId}` });
  return asUser(user.id, (tx) => repository.getBookingReviewState(tx, bookingId));
}

/** Creates or edits the parent's review; returns the course id (to refresh its page). */
export async function submitReview(input: SubmitReviewInput): Promise<string> {
  const user = await requireUser({ roles: ["parent"] });
  if (!(await consumeRateLimit(REVIEW_RATE_LIMIT, user.id))) {
    throw new AppError("RATE_LIMITED", "Review rate limit", {
      userMessage: getMessages().messaging.errors.rateLimited,
    });
  }
  return asUser(user.id, (tx) => repository.submitReview(tx, input.bookingId, input.rating, input.comment));
}

export async function getMyInstructorReviews(): Promise<InstructorReview[]> {
  const user = await requireUser({ roles: ["instructor"], next: "/dashboard/reviews" });
  return asUser(user.id, (tx) => repository.listInstructorReviews(tx));
}

export async function replyToReview(input: ReplyReviewInput): Promise<"replySaved"> {
  const user = await requireUser({ roles: ["instructor"] });
  await asUser(user.id, (tx) => repository.replyToReview(tx, input.reviewId, input.reply));
  return "replySaved";
}

export async function reportReview(input: ReportReviewInput): Promise<"reported"> {
  const user = await requireUser({ roles: ["instructor"] });
  await asUser(user.id, (tx) => repository.reportReview(tx, input.reviewId, input.reason));
  return "reported";
}

export async function getAdminReviews(
  tab: AdminReviewTab,
  page: number,
  pageSize: number,
): Promise<{ reviews: AdminReview[]; total: number }> {
  const user = await requireUser({ roles: ["admin"], next: "/admin/reviews" });
  return asUser(user.id, (tx) =>
    repository.listAdminReviews(tx, tab, { limit: pageSize, offset: (Math.max(page, 1) - 1) * pageSize }),
  );
}

export async function moderateReview(
  input: ModerateReviewInput,
): Promise<"hidden" | "published" | "dismissed"> {
  const user = await requireUser({ roles: ["admin"], next: "/admin/reviews" });
  await asUser(user.id, (tx) =>
    repository.moderateReview(tx, input.reviewId, input.action, input.reason ?? null),
  );
  return input.action === "hide" ? "hidden" : input.action === "publish" ? "published" : "dismissed";
}
