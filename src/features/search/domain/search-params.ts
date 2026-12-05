import { z } from "zod";
import type { DayOfWeek } from "@/utils/format";

/**
 * Marketplace search query, parsed from the URL (`/courses?category=swimming&age=7`).
 * The URL is the single source of truth, so every search is shareable,
 * bookmarkable and works without JavaScript. Invalid values are dropped
 * silently (a bad link should still show results, not an error).
 */

export const SORT_OPTIONS = ["soonest", "price_asc", "price_desc", "rating", "newest"] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];
export const DEFAULT_SORT: SortOption = "soonest";

export const RATING_OPTIONS = [3, 4, 4.5] as const;
export const SEARCH_PAGE_SIZE = 12;
export const MAX_AGE = 18;
const MAX_PRICE_SHEKELS = 100_000;

export interface CourseSearchQuery {
  q?: string;
  category?: string;
  city?: string;
  /** Child's age in years: courses whose age range includes it. */
  age?: number;
  /** Whole shekels (the URL is human-readable; converted to agorot in SQL params). */
  minPrice?: number;
  maxPrice?: number;
  /** ISO dates bounding the course start date. */
  startFrom?: string;
  startTo?: string;
  /** Suitable days: every meeting of the course falls on one of them. */
  days: DayOfWeek[];
  /** Minimum instructor rating. */
  minRating?: number;
  /** Only courses with free seats. */
  available: boolean;
  sort: SortOption;
  page: number;
}

export type RawSearchParams = Record<string, string | string[] | undefined>;

const slug = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(80);
const isoDate = z.iso.date();
const intInRange = (min: number, max: number) => z.coerce.number().int().min(min).max(max);

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const all = (value: string | string[] | undefined) =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];

/** Returns the parsed value, or undefined when the raw value is missing/invalid. */
function optional<T>(schema: z.ZodType<T>, raw: string | undefined): T | undefined {
  if (raw === undefined || raw.trim() === "") return undefined;
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
}

export function parseSearchParams(raw: RawSearchParams): CourseSearchQuery {
  const q = first(raw.q)?.replace(/\s+/g, " ").trim().slice(0, 100);
  let minPrice = optional(intInRange(0, MAX_PRICE_SHEKELS), first(raw.minPrice));
  let maxPrice = optional(intInRange(0, MAX_PRICE_SHEKELS), first(raw.maxPrice));
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }
  let startFrom = optional(isoDate, first(raw.startFrom));
  let startTo = optional(isoDate, first(raw.startTo));
  if (startFrom && startTo && startFrom > startTo) [startFrom, startTo] = [startTo, startFrom];

  const days = [
    ...new Set(
      all(raw.days).flatMap((value) => {
        const day = optional(intInRange(0, 6), value);
        return day === undefined ? [] : [day as DayOfWeek];
      }),
    ),
  ].sort((a, b) => a - b);

  const rating = optional(z.coerce.number(), first(raw.minRating));
  const sort = optional(z.enum(SORT_OPTIONS), first(raw.sort)) ?? DEFAULT_SORT;
  const available = ["1", "true", "on"].includes(first(raw.available) ?? "");

  return {
    q: q || undefined,
    category: optional(slug, first(raw.category)),
    city: optional(slug, first(raw.city)),
    age: optional(intInRange(0, MAX_AGE), first(raw.age)),
    minPrice,
    maxPrice,
    startFrom,
    startTo,
    days: days.length === 7 ? [] : days,
    minRating: RATING_OPTIONS.find((option) => option === rating),
    available,
    sort,
    page: optional(intInRange(1, 10_000), first(raw.page)) ?? 1,
  };
}

/** Serializes a query back to URL parameters (defaults omitted, stable order). */
export function toSearchParams(query: Partial<CourseSearchQuery>): URLSearchParams {
  const params = new URLSearchParams();
  const set = (key: string, value: string | number | undefined) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  };
  set("q", query.q);
  set("category", query.category);
  set("city", query.city);
  set("age", query.age);
  set("minPrice", query.minPrice);
  set("maxPrice", query.maxPrice);
  set("startFrom", query.startFrom);
  set("startTo", query.startTo);
  for (const day of query.days ?? []) params.append("days", String(day));
  set("minRating", query.minRating);
  if (query.available) params.set("available", "1");
  if (query.sort && query.sort !== DEFAULT_SORT) params.set("sort", query.sort);
  if (query.page && query.page > 1) params.set("page", String(query.page));
  return params;
}

/** Builds a `/courses` URL for a query. */
export function searchHref(query: Partial<CourseSearchQuery>): string {
  const params = toSearchParams(query).toString();
  return params ? `/courses?${params}` : "/courses";
}

/** Filters (not sort/page) that are currently narrowing the results. */
export type FilterKey =
  | "q"
  | "category"
  | "city"
  | "age"
  | "minPrice"
  | "maxPrice"
  | "startFrom"
  | "startTo"
  | "days"
  | "minRating"
  | "available";

export function activeFilterKeys(query: CourseSearchQuery): FilterKey[] {
  const keys: FilterKey[] = [];
  if (query.q) keys.push("q");
  if (query.category) keys.push("category");
  if (query.city) keys.push("city");
  if (query.age !== undefined) keys.push("age");
  if (query.minPrice !== undefined) keys.push("minPrice");
  if (query.maxPrice !== undefined) keys.push("maxPrice");
  if (query.startFrom) keys.push("startFrom");
  if (query.startTo) keys.push("startTo");
  if (query.days.length > 0) keys.push("days");
  if (query.minRating !== undefined) keys.push("minRating");
  if (query.available) keys.push("available");
  return keys;
}

/** The same query without one filter (and back on page 1). */
export function withoutFilter(query: CourseSearchQuery, key: FilterKey): CourseSearchQuery {
  const next: CourseSearchQuery = { ...query, page: 1 };
  if (key === "days") next.days = [];
  else if (key === "available") next.available = false;
  else delete next[key];
  return next;
}

/** Splits free text into search terms (max 6) for AND matching. */
export function searchTerms(q: string | undefined): string[] {
  if (!q) return [];
  return q
    .split(" ")
    .filter((term) => term.length > 0)
    .slice(0, 6);
}
