import type { IsoDate, UUID } from "@/types/common";

/** A child on a parent's account (data minimisation: first name + birth date only). */
export interface Child {
  id: UUID;
  firstName: string;
  birthDate: IsoDate;
}

export interface ParentSettings {
  /** Slug of the parent's home town, used to suggest nearby courses. */
  citySlug: string | null;
}
