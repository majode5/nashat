import { Archive, CalendarDays, Copy, Eye, ExternalLink, Pencil, Trash2, Undo2, Users } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Badge, LinkButton } from "@/components/ui";
import { getMessages } from "@/i18n";
import { formatDateRange, formatPrice } from "@/utils/format";
import { isPubliclyListed } from "../domain/course-status";
import { courseCapabilities } from "../domain/publication";
import type { OwnCourseSummary } from "../types";
import { CourseCommandButton } from "./course-command-button";
import { CourseStatusBadge } from "./course-status-badge";

const t = getMessages().dashboard.courses;

/** The instructor's courses with their status and the actions each status allows. */
export function OwnCourseList({
  courses,
  returnTo = "/dashboard/courses",
}: {
  courses: readonly OwnCourseSummary[];
  /** Current page (with its query), where command confirmations are shown. */
  returnTo?: string;
}) {
  return (
    <ul className="grid gap-3">
      {courses.map((course) => (
        <OwnCourseRow key={course.id} course={course} returnTo={returnTo} />
      ))}
    </ul>
  );
}

function OwnCourseRow({ course, returnTo }: { course: OwnCourseSummary; returnTo: string }) {
  const can = courseCapabilities(course.status);
  const note =
    course.statusReason === "requirements_missing" || course.statusReason === "ended"
      ? t.statusNotes[course.statusReason]
      : course.status === "pending_approval"
        ? t.statusNotes.pending_approval
        : course.status === "suspended"
          ? `${t.statusNotes.suspended}${course.statusReason ? ` ${course.statusReason}` : ""}`
          : null;

  return (
    <li className="grid gap-3 rounded-xl border border-line bg-surface p-3 sm:grid-cols-[8rem_minmax(0,1fr)] sm:p-4">
      <div className="relative hidden aspect-[4/3] overflow-hidden rounded-lg bg-neutral-100 sm:block">
        {course.coverUrl && (
          <Image src={course.coverUrl} alt="" fill sizes="8rem" className="object-cover" unoptimized />
        )}
      </div>
      <div className="grid min-w-0 gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <Link
            href={`/dashboard/courses/${course.id}`}
            className="min-w-0 text-base font-semibold hover:text-primary-700 hover:underline"
          >
            {course.title ?? t.untitled}
          </Link>
          <CourseStatusBadge status={course.status} />
        </div>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
          {(course.categoryName || course.cityName) && (
            <span>{[course.categoryName, course.cityName].filter(Boolean).join(" · ")}</span>
          )}
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-4" aria-hidden />
            {course.startDate && course.endDate
              ? formatDateRange(course.startDate, course.endDate)
              : t.noDates}
          </span>
          {course.capacity !== null && (
            <span className="inline-flex items-center gap-1">
              <Users className="size-4" aria-hidden />
              {t.seats(course.reservedSeats, course.capacity)}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Eye className="size-4" aria-hidden />
            {t.views(course.viewCount)}
          </span>
          {course.priceAgorot !== null && <span>{formatPrice(course.priceAgorot)}</span>}
        </p>
        {note && <p className="text-sm text-ink-muted">{note}</p>}
        {can.submit && course.issues.length > 0 && (
          <div>
            <Badge tone="warning">{t.missingCount(course.issues.length)}</Badge>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {can.edit && (
            <LinkButton
              href={`/dashboard/courses/${course.id}`}
              size="sm"
              variant="secondary"
              startIcon={<Pencil />}
            >
              {t.actions.edit}
            </LinkButton>
          )}
          {isPubliclyListed(course.status) && (
            <LinkButton href={`/courses/${course.id}`} size="sm" variant="ghost" startIcon={<ExternalLink />}>
              {t.actions.view}
            </LinkButton>
          )}
          <CourseCommandButton
            returnTo={returnTo}
            courseId={course.id}
            command="duplicate"
            label={t.actions.duplicate}
            icon={<Copy />}
            variant="ghost"
          />
          {can.unpublish && (
            <CourseCommandButton
              returnTo={returnTo}
              courseId={course.id}
              command="unpublish"
              label={t.actions.unpublish}
              confirmText={t.actions.unpublishConfirm}
              icon={<Undo2 />}
              variant="ghost"
            />
          )}
          {can.archive && (
            <CourseCommandButton
              returnTo={returnTo}
              courseId={course.id}
              command="archive"
              label={t.actions.archive}
              confirmText={t.actions.archiveConfirm}
              icon={<Archive />}
              variant="ghost"
            />
          )}
          {can.delete && (
            <CourseCommandButton
              returnTo={returnTo}
              courseId={course.id}
              command="delete"
              label={t.actions.delete}
              confirmText={t.actions.deleteConfirm}
              icon={<Trash2 />}
              variant="danger"
            />
          )}
        </div>
      </div>
    </li>
  );
}
