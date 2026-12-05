import { BadgeCheck, MessageSquareQuote } from "lucide-react";
import { Avatar, EmptyState, RatingStars } from "@/components/ui";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";
import { formatDate } from "@/utils/format";
import type { PublicReview } from "../types";

export interface ReviewListProps {
  reviews: readonly PublicReview[];
  /** Show which course each review is about (instructor profile). */
  showCourse?: boolean;
  className?: string;
}

/** Parent reviews with optional instructor replies. */
export function ReviewList({ reviews, showCourse = false, className }: ReviewListProps) {
  const t = getMessages().reviews;
  if (reviews.length === 0) {
    return <EmptyState icon={MessageSquareQuote} title={t.noReviews} className="py-8" />;
  }

  return (
    <ul className={cn("grid gap-4", className)}>
      {reviews.map((review) => (
        <li key={review.id} className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar name={review.reviewerName} size="sm" />
              <div className="grid">
                <span className="font-semibold">{review.reviewerName}</span>
                <span className="text-xs text-ink-subtle">{formatDate(new Date(review.createdAt))}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {review.isVerifiedBooking && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
                  <BadgeCheck className="size-4" aria-hidden />
                  {t.verified}
                </span>
              )}
              <RatingStars value={review.rating} />
            </div>
          </div>
          {showCourse && <p className="text-sm text-ink-muted">{t.onCourse(review.courseTitle)}</p>}
          {review.comment && <p className="leading-relaxed text-pretty">{review.comment}</p>}
          {review.instructorReply && (
            <div className="rounded-lg border-s-4 border-primary-300 bg-primary-50/60 px-4 py-3">
              <p className="mb-1 text-sm font-semibold text-primary-800">{t.instructorReply}</p>
              <p className="text-sm leading-relaxed">{review.instructorReply}</p>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
