import { getMessages } from "@/i18n";

/** Formats a suitable age range, e.g. (6, 10) → "6–10 سنوات". */
export function formatAgeRange(minAge: number, maxAge: number): string {
  const t = getMessages();
  if (minAge === maxAge) {
    return `${minAge} ${minAge > 10 || minAge < 3 ? t.common.year : t.common.years}`;
  }
  return `${minAge}–${maxAge} ${maxAge > 10 ? t.common.year : t.common.years}`;
}
