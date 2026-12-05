/** Public API of the reviews feature (client-safe). */
export { summarizeRatings } from "./domain/rating-summary";
export type { PublicReview, RatingSummary } from "./types";
export { RatingSummaryCard } from "./components/rating-summary-card";
export { ReviewList, type ReviewListProps } from "./components/review-list";
