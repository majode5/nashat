import "server-only";
import type { SelectOption } from "@/components/ui";
import { getActiveCategories } from "@/features/categories/server";

/** Active categories as select options (admins add categories without code changes). */
export async function getCategoryOptions(): Promise<SelectOption[]> {
  const categories = await getActiveCategories();
  return categories.map((category) => ({ value: category.slug, label: category.name }));
}
