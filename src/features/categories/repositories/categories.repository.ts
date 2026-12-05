import "server-only";
import type { DbExecutor } from "@/lib/db";
import { localize } from "@/i18n/localize";
import type { LocalizedText } from "@/types/common";
import type { CategorySummary } from "../types";

interface CategoryRow {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText | null;
  icon: string;
  course_count: number;
}

/** Active categories in admin-defined order, with their open-course counts. */
export async function listActiveCategories(
  tx: DbExecutor,
  options: { includeDemo: boolean },
): Promise<CategorySummary[]> {
  const rows = await tx.query<CategoryRow>(
    `select c.id, c.slug, c.name, c.description, c.icon,
            count(l.id)::int as course_count
       from public.categories c
       left join public.public_course_listings l
              on l.category_id = c.id and ($1 or not l.is_demo)
      where c.is_active
      group by c.id
      order by c.sort_order, c.slug`,
    [options.includeDemo],
  );
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: localize(row.name),
    description: row.description ? localize(row.description) : null,
    icon: row.icon,
    courseCount: row.course_count,
  }));
}
