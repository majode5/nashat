/** Public API of the reviews feature (client-safe). */
export { summarizeRatings } from "./domain/rating-summary";
export {
  ADMIN_REVIEW_TABS,
  REVIEW_COMMENT_MAX_LENGTH,
  adminReviewActions,
  isAdminReviewTab,
  reviewerDisplayName,
} from "./domain/reviewing";
export type {
  AdminReview,
  AdminReviewTab,
  BookingReviewState,
  InstructorReview,
  MyReview,
  PublicReview,
  RatingSummary,
  ReviewStatus,
} from "./types";
export { moderateReviewAction } from "./actions/reviews.actions";
export { InstructorReviewCard } from "./components/instructor-review-card";
export { RatingSummaryCard } from "./components/rating-summary-card";
export { ReviewForm } from "./components/review-form";
export { ReviewList, type ReviewListProps } from "./components/review-list";
