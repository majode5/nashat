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
  instructorActionNeedsReason,
  instructorActions,
  instructorCommandAction,
} from "@/features/administration";
import { getAdminInstructor, getAuditLog } from "@/features/administration/server";
import { CourseStatusBadge, type CourseStatus } from "@/features/courses";
import { getMessages } from "@/i18n";
import { localize } from "@/i18n/localize";
import { formatDate, formatPrice } from "@/utils/format";
import type { SearchParams } from "../../_lib/params";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.instructors.title };

export default async function AdminInstructorPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const t = getMessages().admin;
  const i = t.instructors;
  const { id } = await params;
  const query = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const instructor = await getAdminInstructor(id);
  if (!instructor) notFound();
  const history = await getAuditLog({ entityType: "instructor", entityId: id });
  const returnTo = `/admin/instructors/${id}`;

  const facts: [string, string | null][] = [
    [i.email, instructor.email],
    [i.phone, instructor.phone],
    [t.instructors.columns.city, instructor.cityName ? localize(instructor.cityName) : null],
    [i.experience, instructor.yearsExperience === null ? null : String(instructor.yearsExperience)],
    [
      t.instructors.columns.subscription,
      instructor.planName ? localize(instructor.planName) : i.noSubscription,
    ],
    [t.instructors.columns.joined, formatDate(new Date(instructor.createdAt))],
    [i.approvedAt, instructor.approvedAt ? formatDate(new Date(instructor.approvedAt)) : null],
    [i.balance, formatPrice(instructor.balanceAgorot)],
  ];

  return (
    <div className="grid grid-cols-1 gap-6">
      <Link href="/admin/instructors" className="inline-flex items-center gap-1 text-sm text-primary-700">
        <ArrowRight className="size-4" aria-hidden />
        {t.common.back}
      </Link>
      <DoneAlert done={query.done} messages={i.done} />

      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{instructor.displayName}</h1>
          <InstructorStatusBadge status={instructor.status} />
          <DemoBadge show={instructor.isDemo} />
        </div>
        <p className="text-ink-muted">
          {i.kinds[instructor.kind]}
          {instructor.headline && ` · ${instructor.headline}`}
        </p>
      </div>

      {instructor.accountStatus === "suspended" && <Alert tone="danger">{i.accountSuspended}</Alert>}
      {instructor.statusReason && instructor.status !== "approved" && (
        <Alert tone="warning" title={i.reasonLabel}>
          {instructor.statusReason}
        </Alert>
      )}

      <div className="flex flex-wrap gap-2">
        {instructorActions(instructor.status).map((action) => (
          <AdminCommandForm
            key={action}
            action={instructorCommandAction}
            hidden={{ instructorId: id, action, returnTo }}
            label={i.actions[action]}
            question={i.questions[action]}
            variant={action === "approve" || action === "reinstate" ? "primary" : "danger"}
            fields={instructorActionNeedsReason(action) ? ["reason"] : []}
          />
        ))}
        {instructor.status === "approved" && (
          <LinkButton
            href={`/instructors/${instructor.slug}`}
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
          {instructor.bio && (
            <div className="grid gap-1">
              <h2 className="text-sm text-ink-muted">{i.bio}</h2>
              <p className="whitespace-pre-line">{instructor.bio}</p>
            </div>
          )}
        </CardBody>
      </Card>

      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">{i.courses}</h2>
        {instructor.courses.length === 0 ? (
          <p className="text-ink-muted">{t.common.empty}</p>
        ) : (
          <ul className="grid gap-2">
            {instructor.courses.map((course) => (
              <li key={course.id}>
                <Link
                  href={`/admin/courses/${course.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2 hover:border-primary-300"
                >
                  <span className="font-medium">{course.title}</span>
                  <CourseStatusBadge status={course.status as CourseStatus} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {history.result.items.length > 0 && (
        <section className="grid gap-3">
          <h2 className="text-lg font-semibold">{i.history}</h2>
          <AuditList entries={history.result.items.slice(0, 10)} />
        </section>
      )}
    </div>
  );
}
