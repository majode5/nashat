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

export type ReviewStatus = "published" | "hidden" | "flagged";

/** The parent's own review of a course (edited from the booking page). */
export interface MyReview {
  id: UUID;
  rating: number;
  comment: string | null;
  status: ReviewStatus;
  moderationReason: string | null;
  instructorReply: string | null;
}

/** Review state of one booking for its parent. */
export interface BookingReviewState {
  canReview: boolean;
  review: MyReview | null;
}

/** A review of one of the instructor's courses (dashboard). */
export interface InstructorReview {
  id: UUID;
  courseId: UUID;
  courseTitle: string;
  rating: number;
  comment: string | null;
  reviewerName: string;
  status: ReviewStatus;
  instructorReply: string | null;
  reportedAt: string | null;
  reportReason: string | null;
  createdAt: string;
}

export type AdminReviewTab = "reported" | "hidden" | "all";

export interface AdminReview {
  id: UUID;
  courseId: UUID;
  courseTitle: string;
  instructorId: UUID;
  instructorName: string;
  parentName: string;
  rating: number;
  comment: string | null;
  instructorReply: string | null;
  status: ReviewStatus;
  reportedAt: string | null;
  reportReason: string | null;
  moderationReason: string | null;
  isDemo: boolean;
  createdAt: string;
}
