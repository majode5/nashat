import { Star } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/ui";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";

export interface InstructorSummaryProps {
  slug: string;
  name: string;
  kind: "individual" | "center";
  avatarUrl: string | null;
  ratingAverage: number | null;
  ratingCount: number;
  className?: string;
}

/** Compact instructor block linking to the profile page. */
export function InstructorSummary({
  slug,
  name,
  kind,
  avatarUrl,
  ratingAverage,
  ratingCount,
  className,
}: InstructorSummaryProps) {
  const t = getMessages();
  return (
    <Link
      href={`/instructors/${slug}`}
      className={cn(
        "group flex items-center gap-3 rounded-xl p-1 transition-colors hover:bg-neutral-50",
        className,
      )}
    >
      <Avatar name={name} src={avatarUrl} size="lg" />
      <span className="grid gap-0.5">
        <span className="text-xs text-ink-muted">
          {kind === "center" ? t.course.center : t.course.instructor}
        </span>
        <span className="font-semibold group-hover:text-primary-800">{name}</span>
        <span className="flex items-center gap-1 text-sm text-ink-muted">
          {ratingAverage !== null ? (
            <>
              <Star className="size-4 text-amber-400" fill="currentColor" strokeWidth={0} aria-hidden />
              <span className="font-medium text-ink tabular-nums">{ratingAverage.toFixed(1)}</span>
              <span>· {t.common.reviewsCount(ratingCount)}</span>
            </>
          ) : (
            t.instructor.newInstructor
          )}
        </span>
      </span>
    </Link>
  );
}
