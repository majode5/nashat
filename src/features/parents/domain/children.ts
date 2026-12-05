/** Children per parent account (abuse guard; families rarely exceed it). */
export const MAX_CHILDREN_PER_PARENT = 12;

/** Earliest accepted birth date (mirrors the database check constraint). */
export const MIN_CHILD_BIRTH_DATE = "2000-01-02";

/** Whole years between an ISO birth date and an ISO "today" (both YYYY-MM-DD). */
export function ageInYears(birthDate: string, today: string): number {
  const [by, bm, bd] = birthDate.split("-").map(Number) as [number, number, number];
  const [ty, tm, td] = today.split("-").map(Number) as [number, number, number];
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return Math.max(0, age);
}
