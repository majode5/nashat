import type { UUID } from "@/types/common";

/** An active activity category with the number of open courses in it. */
export interface CategorySummary {
  id: UUID;
  slug: string;
  name: string;
  description: string | null;
  icon: string;
  courseCount: number;
}
