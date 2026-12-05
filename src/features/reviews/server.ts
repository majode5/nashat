import "server-only";

/** Server-only API of the reviews feature. */
export type { ReviewTarget } from "./repositories/reviews.repository";
export { getReviewsOverview, type ReviewsOverview } from "./services/reviews.service";
export { getRatingSummary, listPublicReviews } from "./repositories/reviews.repository";
