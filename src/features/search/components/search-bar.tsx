import { Search } from "lucide-react";
import { Button, Input, Select, type SelectOption } from "@/components/ui";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";
import { MAX_AGE, type CourseSearchQuery } from "../domain/search-params";
import { HiddenFields } from "./hidden-fields";

export interface SearchBarProps {
  categories: readonly SelectOption[];
  cities: readonly SelectOption[];
  /** Current query (results page) — its other filters are preserved. */
  query?: CourseSearchQuery;
  variant?: "hero" | "compact";
  className?: string;
}

const PRESERVED = ["minPrice", "maxPrice", "startFrom", "startTo", "days", "minRating", "available", "sort"];

/**
 * Main search form: what, where, child's age. A plain GET form to /courses —
 * works without JavaScript and produces a shareable URL.
 */
export function SearchBar({ categories, cities, query, variant = "compact", className }: SearchBarProps) {
  const t = getMessages().search;
  const ages: SelectOption[] = Array.from({ length: MAX_AGE }, (_, index) => ({
    value: String(index + 1),
    label: String(index + 1),
  }));

  return (
    <form
      action="/courses"
      method="get"
      role="search"
      className={cn(
        "grid gap-3 rounded-2xl border border-line bg-surface p-3 shadow-raised sm:p-4",
        variant === "hero" ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_0.8fr_auto]",
        className,
      )}
    >
      {query && <HiddenFields query={query} keys={PRESERVED} />}
      <label className={cn("grid gap-1 sm:col-span-2", variant === "compact" && "lg:col-span-1")}>
        <span className="text-xs font-medium text-ink-muted">{t.queryLabel}</span>
        <span className="relative">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle"
            aria-hidden
          />
          <Input
            type="search"
            name="q"
            defaultValue={query?.q ?? ""}
            placeholder={t.queryPlaceholder}
            maxLength={100}
            className="ps-9"
            enterKeyHint="search"
          />
        </span>
      </label>
      <label className="grid gap-1">
        <span className="text-xs font-medium text-ink-muted">{t.categoryLabel}</span>
        <Select
          name="category"
          options={categories}
          placeholder={t.allCategories}
          defaultValue={query?.category ?? ""}
        />
      </label>
      <label className="grid gap-1">
        <span className="text-xs font-medium text-ink-muted">{t.cityLabel}</span>
        <Select name="city" options={cities} placeholder={t.allCities} defaultValue={query?.city ?? ""} />
      </label>
      <label className="grid gap-1">
        <span className="text-xs font-medium text-ink-muted">{t.ageLabel}</span>
        <Select
          name="age"
          options={ages}
          placeholder={t.anyAge}
          defaultValue={query?.age?.toString() ?? ""}
        />
      </label>
      <Button
        type="submit"
        size="md"
        className={cn("self-end", variant === "compact" && "sm:col-span-2 lg:col-span-1")}
      >
        <Search aria-hidden />
        {t.submit}
      </Button>
    </form>
  );
}
