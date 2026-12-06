import "server-only";
import type { DbExecutor } from "@/lib/db";
import { summarizeRatings } from "../domain/rating-summary";
import { reviewerDisplayName } from "../domain/reviewing";
import type {
  AdminReview,
  AdminReviewTab,
  BookingReviewState,
  InstructorReview,
  PublicReview,
  RatingSummary,
  ReviewStatus,
} from "../types";

interface ReviewRow {
  id: string;
  course_id: string;
  course_title: string;
  rating: number;
  comment: string | null;
  instructor_reply: string | null;
  is_verified_booking: boolean;
  reviewer_display_name: string;
  created_at: string;
}

export type ReviewTarget = { instructorId: string } | { courseId: string };

const targetCondition = (target: ReviewTarget) =>
  "instructorId" in target
    ? { sql: "instructor_id = $1", value: target.instructorId }
    : { sql: "course_id = $1", value: target.courseId };

/** Published reviews (newest first) from the privacy-preserving `public_reviews` view. */
export async function listPublicReviews(
  tx: DbExecutor,
  target: ReviewTarget,
  options: { includeDemo: boolean; limit: number },
): Promise<PublicReview[]> {
  const condition = targetCondition(target);
  const rows = await tx.query<ReviewRow>(
    `select id, course_id, course_title, rating, comment, instructor_reply, is_verified_booking,
            reviewer_display_name, created_at
       from public.public_reviews
      where ${condition.sql} and ($2 or not is_demo)
      order by created_at desc, id
      limit $3`,
    [condition.value, options.includeDemo, options.limit],
  );
  return rows.map((row) => ({
    id: row.id,
    courseId: row.course_id,
    courseTitle: row.course_title,
    rating: row.rating,
    comment: row.comment,
    instructorReply: row.instructor_reply,
    isVerifiedBooking: row.is_verified_booking,
    reviewerName: row.reviewer_display_name,
    createdAt: row.created_at,
  }));
}

export async function getRatingSummary(
  tx: DbExecutor,
  target: ReviewTarget,
  options: { includeDemo: boolean },
): Promise<RatingSummary> {
  const condition = targetCondition(target);
  const rows = await tx.query<{ rating: number; count: number }>(
    `select rating, count(*)::int as count
       from public.public_reviews
      where ${condition.sql} and ($2 or not is_demo)
      group by rating`,
    [condition.value, options.includeDemo],
  );
  return summarizeRatings(new Map(rows.map((row) => [row.rating, row.count])));
}

// --- Writing and moderating reviews (Stage 7) ----------------------------------------

/** Whether the caller (a parent) may review the booking's course, and their current review. */
export async function getBookingReviewState(tx: DbExecutor, bookingId: string): Promise<BookingReviewState> {
  const [row] = await tx.query<{
    can_review: boolean;
    id: string | null;
    rating: number | null;
    comment: string | null;
    status: ReviewStatus | null;
    moderation_reason: string | null;
    instructor_reply: string | null;
  }>(
    `select public.booking_can_review(b.id) as can_review, r.id, r.rating, r.comment, r.status,
            r.moderation_reason, r.instructor_reply
       from public.bookings b
       left join public.reviews r on r.course_id = b.course_id and r.parent_id = b.parent_id
      where b.id = $1 and b.parent_id = auth.uid()`,
    [bookingId],
  );
  if (!row) return { canReview: false, review: null };
  return {
    canReview: row.can_review,
    review: row.id
      ? {
          id: row.id,
          rating: row.rating!,
          comment: row.comment,
          status: row.status!,
          moderationReason: row.moderation_reason,
          instructorReply: row.instructor_reply,
        }
      : null,
  };
}

export async function submitReview(
  tx: DbExecutor,
  bookingId: string,
  rating: number,
  comment: string,
): Promise<string> {
  const [row] = await tx.query<{ id: string }>("select public.submit_review($1, $2, $3) as id", [
    bookingId,
    rating,
    comment,
  ]);
  return row!.id;
}

/** Reviews of the caller's courses, newest first (hidden ones included, marked). */
export async function listInstructorReviews(tx: DbExecutor): Promise<InstructorReview[]> {
  const rows = await tx.query<{
    id: string;
    course_id: string;
    course_title: string;
    rating: number;
    comment: string | null;
    parent_name: string;
    status: ReviewStatus;
    instructor_reply: string | null;
    reported_at: string | null;
    report_reason: string | null;
    created_at: string;
  }>(
    `select r.id, r.course_id, c.title as course_title, r.rating, r.comment, u.full_name as parent_name,
            r.status, r.instructor_reply, r.reported_at, r.report_reason, r.created_at
       from public.reviews r
       join public.courses c on c.id = r.course_id
       join public.users u on u.id = r.parent_id
      where r.instructor_id = auth.uid()
      order by r.created_at desc, r.id
      limit 200`,
  );
  return rows.map((row) => ({
    id: row.id,
    courseId: row.course_id,
    courseTitle: row.course_title,
    rating: row.rating,
    comment: row.comment,
    reviewerName: reviewerDisplayName(row.parent_name),
    status: row.status,
    instructorReply: row.instructor_reply,
    reportedAt: row.reported_at,
    reportReason: row.report_reason,
    createdAt: row.created_at,
  }));
}

export async function replyToReview(tx: DbExecutor, reviewId: string, reply: string): Promise<void> {
  await tx.query("select public.reply_to_review($1, $2)", [reviewId, reply]);
}

export async function reportReview(tx: DbExecutor, reviewId: string, reason: string): Promise<void> {
  await tx.query("select public.report_review($1, $2)", [reviewId, reason]);
}

/** Reviews for the administrators' moderation list. */
export async function listAdminReviews(
  tx: DbExecutor,
  tab: AdminReviewTab,
  options: { limit: number; offset: number },
): Promise<{ reviews: AdminReview[]; total: number }> {
  const filter =
    tab === "reported" ? "r.reported_at is not null" : tab === "hidden" ? "r.status = 'hidden'" : "true";
  const rows = await tx.query<{
    id: string;
    course_id: string;
    course_title: string;
    instructor_id: string;
    instructor_name: string;
    parent_name: string;
    rating: number;
    comment: string | null;
    instructor_reply: string | null;
    status: ReviewStatus;
    reported_at: string | null;
    report_reason: string | null;
    moderation_reason: string | null;
    is_demo: boolean;
    created_at: string;
    total: number;
  }>(
    `select r.id, r.course_id, c.title as course_title, r.instructor_id,
            coalesce(ip.display_name, iu.full_name) as instructor_name, pu.full_name as parent_name,
            r.rating, r.comment, r.instructor_reply, r.status, r.reported_at, r.report_reason,
            r.moderation_reason, (pu.is_demo or iu.is_demo) as is_demo, r.created_at,
            count(*) over ()::int as total
       from public.reviews r
       join public.courses c on c.id = r.course_id
       join public.users pu on pu.id = r.parent_id
       join public.users iu on iu.id = r.instructor_id
       left join public.instructor_profiles ip on ip.user_id = r.instructor_id
      where ${filter}
      order by ${tab === "reported" ? "r.reported_at" : "r.created_at"} desc, r.id
      limit $1 offset $2`,
    [options.limit, options.offset],
  );
  return {
    total: rows[0]?.total ?? 0,
    reviews: rows.map((row) => ({
      id: row.id,
      courseId: row.course_id,
      courseTitle: row.course_title,
      instructorId: row.instructor_id,
      instructorName: row.instructor_name,
      parentName: row.parent_name,
      rating: row.rating,
      comment: row.comment,
      instructorReply: row.instructor_reply,
      status: row.status,
      reportedAt: row.reported_at,
      reportReason: row.report_reason,
      moderationReason: row.moderation_reason,
      isDemo: row.is_demo,
      createdAt: row.created_at,
    })),
  };
}

export async function moderateReview(
  tx: DbExecutor,
  reviewId: string,
  action: "hide" | "publish" | "dismiss",
  reason: string | null,
): Promise<void> {
  await tx.query("select public.admin_moderate_review($1, $2, $3)", [reviewId, action, reason]);
}
