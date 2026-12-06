/** Search-param helpers shared by the admin pages. */
export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const param = (value: string | string[] | undefined): string =>
  typeof value === "string" ? value : "";

export const pageParam = (value: string | string[] | undefined): number => {
  const page = Number(param(value));
  return Number.isInteger(page) && page > 0 ? page : 1;
};

/** The current page path with its query, for returnTo after an action. */
export function currentHref(path: string, params: Record<string, string | string[] | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (key !== "done" && typeof value === "string" && value) query.set(key, value);
  }
  const search = query.toString();
  return search ? `${path}?${search}` : path;
}
