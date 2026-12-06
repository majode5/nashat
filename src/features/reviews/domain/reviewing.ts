/** Review rules shared by the UI and services (the database enforces them again). */

export const REVIEW_COMMENT_MAX_LENGTH = 2000;
export const REVIEW_RATINGS = [1, 2, 3, 4, 5] as const;
export const ADMIN_REVIEW_TABS = ["reported", "hidden", "all"] as const;

export function isAdminReviewTab(value: unknown): value is (typeof ADMIN_REVIEW_TABS)[number] {
  return typeof value === "string" && (ADMIN_REVIEW_TABS as readonly string[]).includes(value);
}

/**
 * Privacy-preserving reviewer name: first name + initial of the last name
 * ("نور الهدى عيسى" → "نور ع."). Same rule as the `public_reviews` view.
 */
export function reviewerDisplayName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0]!;
  return `${parts[0]} ${Array.from(parts[parts.length - 1]!)[0]}.`;
}

/** Administrative decisions available for a review in its current state. */
export function adminReviewActions(review: {
  status: string;
  reportedAt: string | null;
}): ("hide" | "publish" | "dismiss")[] {
  if (review.status === "hidden") return ["publish"];
  return review.reportedAt ? ["hide", "dismiss"] : ["hide"];
}
