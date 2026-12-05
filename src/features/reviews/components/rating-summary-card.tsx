import { RatingStars } from "@/components/ui";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";
import type { RatingSummary } from "../types";

/** Average rating with a 5→1 star distribution. */
export function RatingSummaryCard({ summary, className }: { summary: RatingSummary; className?: string }) {
  const t = getMessages();
  if (summary.average === null) return null;

  return (
    <div
      className={cn(
        "flex flex-col gap-5 rounded-xl border border-line bg-surface p-5 sm:flex-row sm:items-center",
        className,
      )}
    >
      <div className="grid justify-items-center gap-1 sm:min-w-36">
        <span className="font-display text-4xl font-bold tabular-nums">{summary.average.toFixed(1)}</span>
        <RatingStars value={summary.average} size="md" />
        <span className="text-sm text-ink-muted">
          {t.reviews.basedOn(t.common.reviewsCount(summary.count))}
        </span>
      </div>
      <ul className="grid flex-1 gap-1.5">
        {[5, 4, 3, 2, 1].map((stars) => {
          const count = summary.distribution[stars - 1] ?? 0;
          const percent = summary.count > 0 ? (count / summary.count) * 100 : 0;
          return (
            <li key={stars} className="flex items-center gap-3 text-sm">
              <span className="w-14 shrink-0 text-ink-muted">{t.reviews.distributionLabel(stars)}</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-100" aria-hidden>
                <span className="block h-full rounded-full bg-amber-400" style={{ width: `${percent}%` }} />
              </span>
              <span className="w-6 shrink-0 text-end text-ink-muted tabular-nums">{count}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
