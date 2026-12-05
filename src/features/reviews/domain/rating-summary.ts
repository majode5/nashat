import type { RatingSummary } from "../types";

/** Builds a rating summary from per-star counts (1–5). */
export function summarizeRatings(countsByStar: ReadonlyMap<number, number>): RatingSummary {
  const distribution: RatingSummary["distribution"] = [0, 0, 0, 0, 0];
  for (const [stars, count] of countsByStar) {
    if (Number.isInteger(stars) && stars >= 1 && stars <= 5) {
      distribution[stars - 1] = (distribution[stars - 1] ?? 0) + count;
    }
  }
  const count = distribution.reduce((sum, value) => sum + value, 0);
  const total = distribution.reduce((sum, value, index) => sum + value * (index + 1), 0);
  return { average: count > 0 ? Math.round((total / count) * 100) / 100 : null, count, distribution };
}
