import { ArrowRight, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, Card, CardBody, LinkButton } from "@/components/ui";
import {
  AdminCommandForm,
  AuditList,
  DemoBadge,
  DoneAlert,
  InstructorStatusBadge,
  courseActionNeedsReason,
  courseCommandAction,
  courseModerationActions,
} from "@/features/administration";
import { getAdminCourse, getAuditLog } from "@/features/administration/server";
import { CourseStatusBadge, type CourseStatus } from "@/features/courses";
import { getMessages } from "@/i18n";
import { localize } from "@/i18n/localize";
import {
  formatAgeRange,
  formatDate,
  formatDateRange,
  formatDayOfWeek,
  formatPrice,
  formatTime,
  type DayOfWeek,
} from "@/utils/format";
import type { SearchParams } from "../../_lib/params";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.courses.title };

export default async function AdminCoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const messages = getMessages();
  const t = messages.admin;
  const c = t.courses;
  const issueLabels: Record<string, string> = messages.dashboard.editor.checklist.issues;
  const { id } = await params;
  const query = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const course = await getAdminCourse(id);
  if (!course) notFound();
  const history = await getAuditLog({ entityType: "course", entityId: id });
  const returnTo = `/admin/courses/${id}`;
  const listed = course.status === "published" || course.status === "full";

  const facts: [string, string | null][] = [
    [c.columns.instructor, course.instructorName],
    [t.catalog.categoriesTitle, course.categoryName ? localize(course.categoryName) : null],
    [
      c.location,
      [course.cityName ? localize(course.cityName) : null, course.venueName, course.venueAddress]
        .filter(Boolean)
        .join(" · ") || null,
    ],
    [
      c.audience,
      course.minAge !== null && course.maxAge !== null ? formatAgeRange(course.minAge, course.maxAge) : null,
    ],
    [
      c.columns.dates,
      course.startDate && course.endDate ? formatDateRange(course.startDate, course.endDate) : null,
    ],
    [c.columns.price, course.priceAgorot !== null ? formatPrice(course.priceAgorot) : null],
    [c.columns.seats, course.capacity !== null ? `${course.reservedSeats}/${course.capacity}` : null],
    [c.bookings, String(course.bookingsCount)],
    [c.submittedAt, course.submittedAt ? formatDate(new Date(course.submittedAt)) : null],
  ];

  return (
    <div className="grid grid-cols-1 gap-6">
      <Link href="/admin/courses" className="inline-flex items-center gap-1 text-sm text-primary-700">
        <ArrowRight className="size-4" aria-hidden />
        {t.common.back}
      </Link>
      <DoneAlert done={query.done} messages={c.done} />

      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{course.title}</h1>
          <CourseStatusBadge status={course.status as CourseStatus} />
          <DemoBadge show={course.isDemo} />
        </div>
        {course.summary && <p className="text-ink-muted">{course.summary}</p>}
      </div>

      {course.statusReason && (
        <Alert tone="warning" title={c.statusReason}>
          {course.statusReason}
        </Alert>
      )}
      {course.instructorStatus !== "approved" && (
        <Alert tone="warning" title={c.columns.instructor}>
          <span className="inline-flex items-center gap-2">
            <Link href={`/admin/instructors/${course.instructorId}`} className="underline">
              {course.instructorName}
            </Link>
            <InstructorStatusBadge status={course.instructorStatus} />
          </span>
        </Alert>
      )}
      {course.status === "pending_approval" && (
        <Alert
          tone={course.issues.length > 0 ? "danger" : "success"}
          title={course.issues.length > 0 ? c.issuesTitle : undefined}
        >
          {course.issues.length > 0
            ? course.issues.map((issue) => issueLabels[issue] ?? issue).join("، ")
            : c.noIssues}
        </Alert>
      )}

      <div className="flex flex-wrap gap-2">
        {courseModerationActions(course.status).map((action) => (
          <AdminCommandForm
            key={action}
            action={courseCommandAction}
            hidden={{ courseId: id, action, returnTo }}
            label={c.actions[action]}
            question={c.questions[action]}
            variant={
              action === "approve" || action === "reinstate"
                ? "primary"
                : action === "reject"
                  ? "outline"
                  : "danger"
            }
            fields={courseActionNeedsReason(action) ? ["reason"] : []}
          />
        ))}
        {listed && (
          <LinkButton
            href={`/courses/${course.id}`}
            variant="ghost"
            size="sm"
            startIcon={<ExternalLink className="size-4" aria-hidden />}
          >
            {t.common.viewPublic}
          </LinkButton>
        )}
      </div>

      <Card>
        <CardBody className="grid gap-4">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {facts.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-ink-muted">{label}</dt>
                <dd className="font-medium break-words">{value ?? t.common.none}</dd>
              </div>
            ))}
          </dl>
          {course.schedule.length > 0 && (
            <div className="grid gap-1 text-sm">
              <h2 className="text-ink-muted">{c.schedule}</h2>
              <ul className="grid gap-1">
                {course.schedule.map((slot) => (
                  <li key={`${slot.day}-${slot.start}`}>
                    {formatDayOfWeek(slot.day as DayOfWeek)}{" "}
                    <span dir="ltr">
                      {formatTime(slot.start)}–{formatTime(slot.end)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {course.description && (
            <div className="grid gap-1">
              <h2 className="text-sm text-ink-muted">{c.description}</h2>
              <p className="whitespace-pre-line">{course.description}</p>
            </div>
          )}
        </CardBody>
      </Card>

      {history.result.items.length > 0 && (
        <section className="grid gap-3">
          <h2 className="text-lg font-semibold">{t.instructors.history}</h2>
          <AuditList entries={history.result.items.slice(0, 10)} />
        </section>
      )}
    </div>
  );
}
