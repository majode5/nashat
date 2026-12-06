import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import { Card, CardBody, LinkButton } from "@/components/ui";
import { AdminPageHeader, StatCard } from "@/features/administration";
import { getAdminOverview } from "@/features/administration/server";
import { getMessages } from "@/i18n";
import { formatPrice } from "@/utils/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.overview.title };

export default async function AdminOverviewPage() {
  const t = getMessages().admin.overview;
  const o = await getAdminOverview();
  const queues = [
    {
      count: o.pendingInstructors,
      text: t.pendingInstructors(o.pendingInstructors),
      href: "/admin/instructors",
    },
    { count: o.pendingCourses, text: t.pendingCourses(o.pendingCourses), href: "/admin/courses" },
    {
      count: o.refundsNeedingAttention,
      text: t.refundsAttention(o.refundsNeedingAttention),
      href: "/admin/finance",
    },
    { count: o.heldMessages, text: t.heldMessages(o.heldMessages), href: "/admin/messages" },
    {
      count: o.reportedReviews,
      text: t.reportedReviews(o.reportedReviews),
      href: "/admin/reviews?tab=reported",
    },
  ].filter((queue) => queue.count > 0);

  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader title={t.title} subtitle={t.subtitle} />

      <Card>
        <CardBody className="grid gap-3">
          <h2 className="text-lg font-semibold">{t.queues}</h2>
          {queues.length === 0 ? (
            <p className="text-ink-muted">{t.nothingPending}</p>
          ) : (
            <ul className="grid gap-2">
              {queues.map((queue) => (
                <li
                  key={queue.href}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-warning-soft px-3 py-2"
                >
                  <span className="font-medium">{queue.text}</span>
                  <LinkButton
                    href={queue.href}
                    size="sm"
                    variant="outline"
                    endIcon={<ArrowLeft className="size-4" aria-hidden />}
                  >
                    {t.review}
                  </LinkButton>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">{t.people}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label={t.stats.parents} value={o.parents} />
          <StatCard label={t.stats.instructors} value={o.approvedInstructors} />
          <StatCard label={t.stats.listedCourses} value={o.listedCourses} />
          <StatCard label={t.stats.activeBookings} value={o.activeBookings} />
        </div>
      </section>

      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">{t.money}</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label={t.stats.onlinePayments} value={formatPrice(o.onlinePaymentsAgorot)} />
          <StatCard label={t.stats.commissions} value={formatPrice(o.commissionsAgorot)} tone="success" />
          <StatCard label={t.stats.owedToInstructors} value={formatPrice(o.owedToInstructorsAgorot)} />
          <StatCard
            label={t.stats.owedByInstructors}
            value={formatPrice(o.owedByInstructorsAgorot)}
            tone={o.owedByInstructorsAgorot > 0 ? "danger" : undefined}
          />
        </div>
      </section>

      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">{t.subscriptions}</h2>
        <div className="grid grid-cols-3 gap-3">
          <StatCard label={t.stats.trialing} value={o.subscriptions.trialing} />
          <StatCard label={t.stats.paying} value={o.subscriptions.active} />
          <StatCard label={t.stats.pastDue} value={o.subscriptions.pastDue} />
        </div>
      </section>
    </div>
  );
}
