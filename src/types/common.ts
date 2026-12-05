/**
 * Cross-cutting types shared by multiple features.
 * Feature-specific types belong in `src/features/<feature>/types.ts`.
 */
import type { Locale, PlannedLocale } from "@/config/i18n";

export type UUID = string;

/** ISO calendar date "YYYY-MM-DD". */
export type IsoDate = string;

/** Localized content stored in JSONB columns. Arabic is always present. */
export type LocalizedText = { [K in Locale]: string } & Partial<Record<PlannedLocale, string>>;

/** Application user roles (mirrors the `user_role` database enum). */
export type UserRole = "parent" | "instructor" | "admin";

/** Paginated list result. */
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
