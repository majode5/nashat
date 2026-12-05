import "server-only";
import type { DbExecutor } from "@/lib/db";
import { localize } from "@/i18n/localize";
import type { LocalizedText } from "@/types/common";
import type { LocationSummary } from "../types";

interface LocationRow {
  id: string;
  slug: string;
  name: LocalizedText;
  region_name: LocalizedText;
  course_count: number;
}

/**
 * Active locations (in active regions) with open-course counts. New cities
 * appear automatically once an admin adds them — nothing is hard-coded.
 */
export async function listActiveLocations(
  tx: DbExecutor,
  options: { includeDemo: boolean },
): Promise<LocationSummary[]> {
  const rows = await tx.query<LocationRow>(
    `select loc.id, loc.slug, loc.name, r.name as region_name,
            count(l.id)::int as course_count
       from public.locations loc
       join public.regions r on r.id = loc.region_id and r.is_active
       left join public.public_course_listings l
              on l.location_id = loc.id and ($1 or not l.is_demo)
      where loc.is_active
      group by loc.id, r.id
      order by r.sort_order, loc.sort_order, loc.slug`,
    [options.includeDemo],
  );
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: localize(row.name),
    regionName: localize(row.region_name),
    courseCount: row.course_count,
  }));
}
