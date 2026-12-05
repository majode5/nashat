import type { IsoDate, UUID } from "@/types/common";
import type { Agorot } from "@/utils/money";
import type { CourseStatus } from "./domain/course-status";
import type { PublicationIssue } from "./domain/publication";
import type { ScheduleSlot } from "./domain/schedule";

export type InstructorKind = "individual" | "center";

/** Course data for cards and lists (already localized, display-ready). */
export interface CourseListItem {
  id: UUID;
  title: string;
  summary: string | null;
  minAge: number;
  maxAge: number;
  priceAgorot: Agorot;
  startDate: IsoDate;
  endDate: IsoDate;
  sessionsCount: number;
  capacity: number;
  seatsLeft: number;
  status: CourseStatus;
  coverUrl: string | null;
  category: { slug: string; name: string; icon: string };
  location: { slug: string; name: string };
  instructor: {
    id: UUID;
    slug: string;
    name: string;
    kind: InstructorKind;
    avatarUrl: string | null;
    ratingAverage: number | null;
    ratingCount: number;
  };
  weeklySchedule: ScheduleSlot[];
  isDemo: boolean;
}

/** Everything the course details page shows. */
export interface CourseDetails extends CourseListItem {
  description: string;
  venueName: string | null;
  venueAddress: string | null;
  bookingEnabled: boolean;
  categoryId: UUID;
}

/** A course in the instructor's own list (any status, possibly incomplete). */
export interface OwnCourseSummary {
  id: UUID;
  title: string | null;
  status: CourseStatus;
  statusReason: string | null;
  startDate: IsoDate | null;
  endDate: IsoDate | null;
  capacity: number | null;
  reservedSeats: number;
  viewCount: number;
  priceAgorot: Agorot | null;
  coverUrl: string | null;
  categoryName: string | null;
  cityName: string | null;
  /** Missing publication requirements (empty = ready to submit). */
  issues: PublicationIssue[];
  updatedAt: string;
}

/** Everything the course editor needs. */
export interface OwnCourse {
  id: UUID;
  status: CourseStatus;
  statusReason: string | null;
  title: string | null;
  summary: string | null;
  description: string | null;
  categorySlug: string | null;
  citySlug: string | null;
  venueName: string | null;
  venueAddress: string | null;
  minAge: number | null;
  maxAge: number | null;
  priceAgorot: Agorot | null;
  capacity: number | null;
  reservedSeats: number;
  startDate: IsoDate | null;
  endDate: IsoDate | null;
  sessionsCount: number | null;
  coverPath: string | null;
  coverUrl: string | null;
  schedule: ScheduleSlot[];
  bookingEnabled: boolean;
  allowCashPayment: boolean;
  depositAgorot: Agorot | null;
  issues: PublicationIssue[];
}
