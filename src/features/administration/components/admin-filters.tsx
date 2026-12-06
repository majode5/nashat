import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { Button, Input } from "@/components/ui";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";

const t = getMessages().admin.common;

/** Builds `/path?a=b` from the non-empty params. */
export function adminHref(path: string, params: Record<string, string | number | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== "" && !(key === "page" && value === 1)) {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export interface FilterTab {
  value: string;
  label: string;
  href: string;
}

/** Status filters as a scrollable row of links (works without JavaScript). */
export function FilterTabs({
  tabs,
  current,
  label,
}: {
  tabs: readonly FilterTab[];
  current: string;
  label: string;
}) {
  return (
    <nav aria-label={label} className="min-w-0">
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {tabs.map((tab) => (
          <li key={tab.value} className="shrink-0">
            <Link
              href={tab.href}
              aria-current={tab.value === current ? "page" : undefined}
              className={cn(
                "inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors",
                tab.value === current
                  ? "border-primary-700 bg-primary-700 text-white"
                  : "border-line bg-surface text-ink-muted hover:border-primary-300 hover:text-ink",
              )}
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** GET search form; `keep` holds the other filters to preserve. */
export function AdminSearchForm({
  action,
  q,
  keep = {},
  placeholder = t.searchPlaceholder,
}: {
  action: string;
  q: string;
  keep?: Record<string, string | null | undefined>;
  placeholder?: string;
}) {
  return (
    <form action={action} method="get" role="search" className="flex gap-2">
      {Object.entries(keep).map(([name, value]) =>
        value ? <input key={name} type="hidden" name={name} value={value} /> : null,
      )}
      <Input
        type="search"
        name="q"
        defaultValue={q}
        placeholder={placeholder}
        aria-label={t.search}
        maxLength={100}
        className="min-w-0 flex-1"
      />
      <Button type="submit" variant="secondary" startIcon={<Search className="size-4" aria-hidden />}>
        {t.search}
      </Button>
    </form>
  );
}

const linkClasses =
  "inline-flex h-10 items-center gap-1 rounded-lg border border-line bg-surface px-3 text-sm font-medium hover:border-primary-300 hover:bg-primary-50";

/** Previous / next links with "page x of y". */
export function AdminPagination({
  page,
  total,
  pageSize,
  hrefFor,
}: {
  page: number;
  total: number;
  pageSize: number;
  hrefFor: (page: number) => string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const current = Math.min(page, pages);
  return (
    <nav aria-label={t.page(current, pages)} className="flex flex-wrap items-center justify-center gap-3">
      {current > 1 && (
        <Link href={hrefFor(current - 1)} className={linkClasses} rel="prev">
          <ChevronRight className="size-4" aria-hidden />
          {t.previous}
        </Link>
      )}
      <span className="text-sm text-ink-muted">{t.page(current, pages)}</span>
      {current < pages && (
        <Link href={hrefFor(current + 1)} className={linkClasses} rel="next">
          {t.next}
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
      )}
    </nav>
  );
}
