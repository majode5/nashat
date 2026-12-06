import Link from "next/link";
import { Badge, RatingStars } from "@/components/ui";
import { getMessages } from "@/i18n";
import { formatDate } from "@/utils/format";
import type { InstructorReview } from "../types";
import { InstructorReviewActions } from "./instructor-review-actions";

const t = getMessages().reviewing.instructor;

/** One review of the instructor's course, with reply / report controls. */
export function InstructorReviewCard({ review }: { review: InstructorReview }) {
  const hidden = review.status === "hidden";
  return (
    <article className="grid min-w-0 gap-3 rounded-xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="grid min-w-0 gap-0.5">
          <span className="font-semibold">{review.reviewerName}</span>
          <Link
            href={`/courses/${review.courseId}`}
            className="truncate text-sm text-ink-muted hover:underline"
          >
            {review.courseTitle}
          </Link>
          <span className="text-xs text-ink-subtle">{formatDate(new Date(review.createdAt))}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hidden && <Badge tone="danger">{t.hiddenBadge}</Badge>}
          {review.reportedAt && <Badge tone="warning">{t.reportedBadge}</Badge>}
          <RatingStars value={review.rating} />
        </div>
      </div>
      {review.comment && <p className="leading-relaxed break-words whitespace-pre-wrap">{review.comment}</p>}
      {review.instructorReply && (
        <div className="rounded-lg border-s-4 border-primary-300 bg-primary-50/60 px-4 py-3">
          <p className="mb-1 text-sm font-semibold text-primary-800">
            {getMessages().reviews.instructorReply}
          </p>
          <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">{review.instructorReply}</p>
        </div>
      )}
      {!hidden && (
        <InstructorReviewActions
          reviewId={review.id}
          reply={review.instructorReply}
          canReport={review.reportedAt === null}
        />
      )}
    </article>
  );
}
