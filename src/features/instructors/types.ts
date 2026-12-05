import type { InstructorKind } from "@/features/courses";
import type { IsoDate, UUID } from "@/types/common";
import type { ContactOption } from "./domain/contact-options";

/** Public instructor/center profile (approved instructors only). */
export interface InstructorProfile {
  id: UUID;
  slug: string;
  kind: InstructorKind;
  displayName: string;
  headline: string | null;
  bio: string | null;
  avatarUrl: string | null;
  coverUrl: string | null;
  yearsExperience: number | null;
  ratingAverage: number | null;
  ratingCount: number;
  locationName: string | null;
  memberSince: IsoDate;
  contactOptions: ContactOption[];
  isDemo: boolean;
}

export type InstructorStatus = "pending" | "approved" | "rejected" | "suspended";

/** The instructor's own, editable view of their profile (any status). */
export interface OwnInstructorProfile {
  slug: string;
  kind: InstructorKind;
  displayName: string;
  headline: string | null;
  bio: string | null;
  yearsExperience: number | null;
  citySlug: string | null;
  publicPhone: string | null;
  publicWhatsapp: string | null;
  publicEmail: string | null;
  websiteUrl: string | null;
  showContactInfo: boolean;
  status: InstructorStatus;
  statusReason: string | null;
}
