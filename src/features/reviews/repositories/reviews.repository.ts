import "server-only";
import type { DbExecutor } from "@/lib/db";
import { summarizeRatings } from "../domain/rating-summary";
import type { PublicReview, RatingSummary } from "../types";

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
