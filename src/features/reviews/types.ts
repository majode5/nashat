import type { UUID } from "@/types/common";

export interface PublicReview {
  id: UUID;
  courseId: UUID;
  courseTitle: string;
  rating: number;
  comment: string | null;
  instructorReply: string | null;
  isVerifiedBooking: boolean;
  /** First name + last-name initial only (privacy). */
  reviewerName: string;
  createdAt: string;
}

export interface RatingSummary {
  average: number | null;
  count: number;
  /** Number of reviews per star value (index 0 = 1 star … 4 = 5 stars). */
  distribution: [number, number, number, number, number];
}
