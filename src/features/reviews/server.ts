import "server-only";

/** Server-only API of the reviews feature. */
export type { ReviewTarget } from "./repositories/reviews.repository";
export {
  REVIEW_RATE_LIMIT,
  getAdminReviews,
  getMyBookingReview,
  getMyInstructorReviews,
  getReviewsOverview,
  mapReviewError,
  moderateReview,
  replyToReview,
  reportReview,
  submitReview,
  type ReviewsOverview,
} from "./services/reviews.service";
export { getRatingSummary, listPublicReviews } from "./repositories/reviews.repository";
export * as reviewsRepository from "./repositories/reviews.repository";
