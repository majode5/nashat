import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";
import { searchHref, type CourseSearchQuery } from "../domain/search-params";

export interface PaginationProps {
  query: CourseSearchQuery;
  total: number;
  pageSize: number;
}

/** Page numbers to show: first, last, current ±1, with gaps as null. */
export function pageWindow(current: number, totalPages: number): (number | null)[] {
  const pages = new Set([1, totalPages, current - 1, current, current + 1]);
  const sorted = [...pages].filter((page) => page >= 1 && page <= totalPages).sort((a, b) => a - b);
  const result: (number | null)[] = [];
  sorted.forEach((page, index) => {
    const previous = sorted[index - 1];
    if (previous !== undefined && page - previous > 1) result.push(null);
    result.push(page);
  });
  return result;
}

const linkClasses =
  "inline-flex h-10 min-w-10 items-center justify-center gap-1 rounded-lg border border-line bg-surface px-3 text-sm font-medium transition-colors hover:border-primary-300 hover:bg-primary-50";

/** Results pagination as plain links. */
export function Pagination({ query, total, pageSize }: PaginationProps) {
  const t = getMessages().search;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;
  const current = Math.min(query.page, totalPages);
  const href = (page: number) => searchHref({ ...query, page });

  return (
    <nav aria-label={t.pagination} className="flex flex-wrap items-center justify-center gap-2">
      {current > 1 && (
        <Link href={href(current - 1)} className={linkClasses} rel="prev">
          <ChevronRight className="size-4" aria-hidden />
          {t.previousPage}
        </Link>
      )}
      {pageWindow(current, totalPages).map((page, index) =>
        page === null ? (
          <span key={`gap-${index}`} className="px-1 text-ink-subtle" aria-hidden>
            …
          </span>
        ) : (
          <Link
            key={page}
            href={href(page)}
            aria-current={page === current ? "page" : undefined}
            aria-label={t.pageOf(page, totalPages)}
            className={cn(
              linkClasses,
              page === current && "border-primary-700 bg-primary-700 text-white hover:bg-primary-700",
            )}
          >
            {page}
          </Link>
        ),
      )}
      {current < totalPages && (
        <Link href={href(current + 1)} className={linkClasses} rel="next">
          {t.nextPage}
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
      )}
    </nav>
  );
}
