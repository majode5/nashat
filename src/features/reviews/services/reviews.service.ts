import "server-only";
import { shouldShowDemoData, withPublicScope } from "@/lib/db";
import { getRatingSummary, listPublicReviews, type ReviewTarget } from "../repositories/reviews.repository";
import type { PublicReview, RatingSummary } from "../types";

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
