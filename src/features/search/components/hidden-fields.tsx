import { toSearchParams, type CourseSearchQuery } from "../domain/search-params";

/**
 * Re-submits parts of the current query as hidden inputs, so a form that edits
 * some filters keeps the others (GET forms replace the whole query string).
 */
export function HiddenFields({
  query,
  keys,
}: {
  query: Partial<CourseSearchQuery>;
  keys: readonly string[];
}) {
  const params = toSearchParams(query);
  return (
    <>
      {[...params.entries()]
        .filter(([key]) => keys.includes(key))
        .map(([key, value]) => (
          <input key={`${key}-${value}`} type="hidden" name={key} value={value} />
        ))}
    </>
  );
}
