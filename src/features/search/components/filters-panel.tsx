import type { ReactNode } from "react";
import { Button, Checkbox, Input, LinkButton } from "@/components/ui";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";
import { DAYS_OF_WEEK, formatDayOfWeek } from "@/utils/format";
import { RATING_OPTIONS, type CourseSearchQuery } from "../domain/search-params";
import { HiddenFields } from "./hidden-fields";

export interface FiltersPanelProps {
  query: CourseSearchQuery;
  /** Distinguishes element ids when the panel is rendered twice (mobile + desktop). */
  idPrefix: string;
  className?: string;
}

const PRESERVED = ["q", "category", "city", "age", "sort"];

function Fieldset({ legend, hint, children }: { legend: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-2.5 border-b border-line pb-5 last-of-type:border-0">
      <legend className="mb-2.5 font-semibold">{legend}</legend>
      {children}
      {hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </fieldset>
  );
}

/** Advanced filters (price, dates, days, rating, availability). GET form. */
export function FiltersPanel({ query, idPrefix, className }: FiltersPanelProps) {
  const t = getMessages().search;
  const id = (name: string) => `${idPrefix}-${name}`;

  return (
    <form action="/courses" method="get" className={cn("grid gap-5", className)}>
      <HiddenFields query={query} keys={PRESERVED} />

      <Fieldset legend={t.priceLabel}>
        <div className="grid grid-cols-2 gap-3">
          <label htmlFor={id("minPrice")} className="grid gap-1 text-sm text-ink-muted">
            {t.minPrice}
            <Input
              id={id("minPrice")}
              name="minPrice"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              defaultValue={query.minPrice ?? ""}
            />
          </label>
          <label htmlFor={id("maxPrice")} className="grid gap-1 text-sm text-ink-muted">
            {t.maxPrice}
            <Input
              id={id("maxPrice")}
              name="maxPrice"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              defaultValue={query.maxPrice ?? ""}
            />
          </label>
        </div>
      </Fieldset>

      <Fieldset legend={t.startDateLabel}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <label htmlFor={id("startFrom")} className="grid gap-1 text-sm text-ink-muted">
            {t.startFrom}
            <Input id={id("startFrom")} name="startFrom" type="date" defaultValue={query.startFrom ?? ""} />
          </label>
          <label htmlFor={id("startTo")} className="grid gap-1 text-sm text-ink-muted">
            {t.startTo}
            <Input id={id("startTo")} name="startTo" type="date" defaultValue={query.startTo ?? ""} />
          </label>
        </div>
      </Fieldset>

      <Fieldset legend={t.daysLabel} hint={t.daysHint}>
        <div className="grid grid-cols-2 gap-2">
          {DAYS_OF_WEEK.map((day) => (
            <Checkbox
              key={day}
              id={id(`day-${day}`)}
              name="days"
              value={day}
              label={formatDayOfWeek(day)}
              defaultChecked={query.days.includes(day)}
            />
          ))}
        </div>
      </Fieldset>

      <Fieldset legend={t.minRatingLabel}>
        <div className="grid gap-2">
          {[undefined, ...RATING_OPTIONS].map((rating) => (
            <label
              key={rating ?? "any"}
              className="flex cursor-pointer items-center gap-3 text-sm font-medium"
            >
              <input
                type="radio"
                name="minRating"
                value={rating ?? ""}
                defaultChecked={query.minRating === rating}
                className="size-4.5 accent-primary-700"
              />
              {rating === undefined ? t.anyRating : t.ratingAtLeast(rating)}
            </label>
          ))}
        </div>
      </Fieldset>

      <Fieldset legend={t.seatsLegend}>
        <Checkbox
          id={id("available")}
          name="available"
          value="1"
          label={t.availableOnly}
          defaultChecked={query.available}
        />
      </Fieldset>

      <div className="flex items-center gap-3">
        <Button type="submit" className="flex-1">
          {t.applyFilters}
        </Button>
        <LinkButton href="/courses" variant="ghost">
          {t.clearFilters}
        </LinkButton>
      </div>
    </form>
  );
}
