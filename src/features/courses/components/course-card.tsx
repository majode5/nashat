import { CalendarDays, MapPin, Repeat, Star, Users } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui";
import { PriceTag } from "@/components/shared";
import { CategoryIcon } from "@/features/categories";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";
import { formatAgeRange, formatDate, formatDayOfWeek } from "@/utils/format";
import { scheduleDays } from "../domain/schedule";
import type { CourseListItem } from "../types";
import { CourseCover } from "./course-cover";
import { SeatsIndicator } from "./seats-indicator";

export interface CourseCardProps {
  course: CourseListItem;
  /** Load the cover eagerly (first cards above the fold). */
  priority?: boolean;
  className?: string;
}

/** Course summary card; the whole card links to the course page. */
export function CourseCard({ course, priority, className }: CourseCardProps) {
  const t = getMessages();
  const days = scheduleDays(course.weeklySchedule).map((day) => formatDayOfWeek(day));

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-card transition-shadow hover:shadow-raised",
        className,
      )}
    >
      <div className="relative">
        <CourseCover
          url={course.coverUrl}
          alt=""
          categoryIcon={course.category.icon}
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          priority={priority}
          className="transition-transform duration-300 group-hover:scale-[1.02]"
        />
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <Badge tone="neutral" size="md" className="bg-surface/95 shadow-card backdrop-blur">
            <CategoryIcon icon={course.category.icon} className="size-4 text-primary-700" />
            {course.category.name}
          </Badge>
          {course.isDemo && (
            <Badge tone="warning" className="shadow-card">
              {t.common.demoBadge}
            </Badge>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <div className="grid gap-1">
          <h3 className="text-lg leading-snug font-semibold text-balance">
            <Link
              href={`/courses/${course.id}`}
              className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
            >
              {course.title}
            </Link>
          </h3>
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-muted">
            <span>{course.instructor.name}</span>
            {course.instructor.ratingAverage !== null && (
              <span className="inline-flex items-center gap-1 font-medium text-ink">
                <Star className="size-3.5 text-amber-400" fill="currentColor" strokeWidth={0} aria-hidden />
                <span className="tabular-nums">{course.instructor.ratingAverage.toFixed(1)}</span>
                <span className="font-normal text-ink-subtle">({course.instructor.ratingCount})</span>
              </span>
            )}
          </p>
        </div>

        <ul className="grid gap-1.5 text-sm text-ink-muted">
          <li className="flex items-center gap-2">
            <MapPin className="size-4 shrink-0 text-primary-600" aria-hidden />
            {course.location.name}
          </li>
          <li className="flex items-center gap-2">
            <Users className="size-4 shrink-0 text-primary-600" aria-hidden />
            {t.course.ages}: {formatAgeRange(course.minAge, course.maxAge)}
          </li>
          <li className="flex items-center gap-2">
            <CalendarDays className="size-4 shrink-0 text-primary-600" aria-hidden />
            {t.course.startsOn(formatDate(course.startDate))}
          </li>
          {days.length > 0 && (
            <li className="flex items-center gap-2">
              <Repeat className="size-4 shrink-0 text-primary-600" aria-hidden />
              {days.join("، ")}
            </li>
          )}
        </ul>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-3">
          <div className="grid gap-0.5">
            <PriceTag amount={course.priceAgorot} size="md" />
            <span className="text-xs text-ink-subtle">{t.common.sessionsCount(course.sessionsCount)}</span>
          </div>
          <SeatsIndicator seatsLeft={course.seatsLeft} capacity={course.capacity} status={course.status} />
        </div>
      </div>
    </article>
  );
}
