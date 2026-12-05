import type { UUID } from "@/types/common";

/** An active city/town with the number of open courses in it. */
export interface LocationSummary {
  id: UUID;
  slug: string;
  name: string;
  regionName: string;
  courseCount: number;
}
