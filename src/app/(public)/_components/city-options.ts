import "server-only";
import type { SelectOption } from "@/components/ui";
import { getActiveLocations } from "@/features/locations/server";

/** Active cities as select options (new cities appear without code changes). */
export async function getCityOptions(): Promise<SelectOption[]> {
  const locations = await getActiveLocations();
  return locations.map((location) => ({ value: location.slug, label: location.name }));
}
