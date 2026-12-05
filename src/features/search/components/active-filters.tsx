import { X } from "lucide-react";
import Link from "next/link";
import { getMessages } from "@/i18n";
import { formatDate, formatDayOfWeek, formatPrice } from "@/utils/format";
import { shekelsToAgorot } from "@/utils/money";
import {
  activeFilterKeys,
  searchHref,
  withoutFilter,
  type CourseSearchQuery,
  type FilterKey,
} from "../domain/search-params";

export interface ActiveFiltersProps {
  query: CourseSearchQuery;
  /** slug → display name lookups. */
  categoryNames: Readonly<Record<string, string>>;
  cityNames: Readonly<Record<string, string>>;
}

/** Removable chips for every filter in effect (each chip is a link without it). */
export function ActiveFilters({ query, categoryNames, cityNames }: ActiveFiltersProps) {
  const t = getMessages().search;
  const keys = activeFilterKeys(query);
  if (keys.length === 0) return null;

  const label = (key: FilterKey): string => {
    switch (key) {
      case "q":
        return t.chipQuery(query.q ?? "");
      case "category":
        return categoryNames[query.category ?? ""] ?? query.category ?? "";
      case "city":
        return cityNames[query.city ?? ""] ?? query.city ?? "";
      case "age":
        return t.chipAge(query.age ?? 0);
      case "minPrice":
        return t.chipMinPrice(formatPrice(shekelsToAgorot(query.minPrice ?? 0)));
      case "maxPrice":
        return t.chipMaxPrice(formatPrice(shekelsToAgorot(query.maxPrice ?? 0)));
      case "startFrom":
        return t.chipStartFrom(formatDate(query.startFrom ?? ""));
      case "startTo":
        return t.chipStartTo(formatDate(query.startTo ?? ""));
      case "days":
        return query.days.map((day) => formatDayOfWeek(day)).join("، ");
      case "minRating":
        return t.chipMinRating(query.minRating ?? 0);
      case "available":
        return t.availableOnly;
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-ink-muted">{t.activeFiltersLabel}:</span>
      {keys.map((key) => {
        const text = label(key);
        return (
          <Link
            key={key}
            href={searchHref(withoutFilter(query, key))}
            scroll={false}
            aria-label={t.removeFilter(text)}
            className="inline-flex items-center gap-1.5 rounded-full border border-primary-200 bg-primary-50 py-1 ps-3 pe-2 text-sm font-medium text-primary-800 transition-colors hover:border-primary-400 hover:bg-primary-100"
          >
            {text}
            <X className="size-3.5" aria-hidden />
          </Link>
        );
      })}
      {keys.length > 1 && (
        <Link
          href="/courses"
          className="text-sm font-medium text-ink-muted underline-offset-4 hover:text-ink hover:underline"
        >
          {t.clearFilters}
        </Link>
      )}
    </div>
  );
}
