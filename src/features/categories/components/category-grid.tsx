import Link from "next/link";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";
import type { CategorySummary } from "../types";
import { CategoryIcon } from "./category-icon";

export interface CategoryGridProps {
  categories: readonly CategorySummary[];
  /** Builds the link for a category (e.g. the search page filtered by it). */
  hrefFor: (category: CategorySummary) => string;
  className?: string;
}

/** Tiles linking to each activity category, with open-course counts. */
export function CategoryGrid({ categories, hrefFor, className }: CategoryGridProps) {
  const t = getMessages();
  return (
    <ul className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4", className)}>
      {categories.map((category) => (
        <li key={category.id}>
          <Link
            href={hrefFor(category)}
            className="group flex h-full items-center gap-3 rounded-xl border border-line bg-surface p-3 shadow-card transition hover:border-primary-300 hover:shadow-raised sm:p-4"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700 transition-colors group-hover:bg-primary-700 group-hover:text-white">
              <CategoryIcon icon={category.icon} className="size-6" />
            </span>
            <span className="grid min-w-0 gap-0.5">
              <span className="truncate font-semibold">{category.name}</span>
              <span className="text-sm text-ink-muted">{t.common.coursesCount(category.courseCount)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
