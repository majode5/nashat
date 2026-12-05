import type { IsoDate, UUID } from "@/types/common";
import type { Agorot } from "@/utils/money";
import type { CourseStatus } from "./domain/course-status";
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
