import type { Metadata } from "next";
import { Alert, Badge, Card, CardBody } from "@/components/ui";
import { requireUser } from "@/features/authentication/server";
import { PlanChooser, StartTrialForm, SubscriptionCommand, daysUntil } from "@/features/subscriptions";
import { getMySubscriptionOverview } from "@/features/subscriptions/server";
import { getMessages } from "@/i18n";
import { formatDate, formatPrice } from "@/utils/format";
import { basisPointsToPercent } from "@/utils/money";

export const metadata: Metadata = { title: getMessages().dashboard.subscription.title };

const statusTone = {
  trialing: "info",
  active: "success",
  past_due: "warning",
  canceled: "neutral",
  expired: "neutral",
} as const;

export default async function SubscriptionPage() {
  const t = getMessages().dashboard;
  const s = t.subscription;
  await requireUser({ roles: ["instructor"], next: "/dashboard/subscription" });
  const overview = await getMySubscriptionOverview();
  const { subscription, plans, bookingAddon } = overview;
  const open = subscription && ["trialing", "active", "past_due"].includes(subscription.status);
  const commission = `${basisPointsToPercent(overview.commissionRateBps)}%`;

  return (
    <div className="grid gap-6">
      <header className="grid gap-1">
        <h1 className="text-2xl font-bold sm:text-3xl">{s.title}</h1>
        <p className="text-ink-muted">{s.subtitle}</p>
      </header>

      {!subscription && (
        <Card>
          <CardBody className="grid gap-4">
            <div className="grid gap-1">
              <h2 className="text-lg font-semibold">{s.trial.title(overview.trial.months)}</h2>
              <p className="text-ink-muted">{s.trial.description}</p>
            </div>
            {!overview.trial.enabled ? (
              <Alert tone="info">{s.trial.unavailable}</Alert>
            ) : !overview.instructorApproved ? (
              <Alert tone="warning">{s.trial.pendingProfile}</Alert>
            ) : (
              <StartTrialForm plans={plans} addon={bookingAddon} defaultPlan="standard" />
            )}
          </CardBody>
        </Card>
      )}

      {subscription && (
        <Card>
          <CardBody className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">{s.current.title}</h2>
              <Badge tone={statusTone[subscription.status]} size="md">
                {s.statuses[subscription.status]}
              </Badge>
            </div>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-ink-muted">{s.current.plan}</dt>
                <dd className="font-semibold">
                  {subscription.plan.name} — {formatPrice(subscription.plan.monthlyPriceAgorot)} {s.perMonth}
                </dd>
              </div>
              <div>
                <dt className="text-ink-muted">{s.current.usage}</dt>
                <dd className="font-semibold">
                  {t.overview.usage(overview.listedCount, subscription.plan.maxActiveCourses)}
                </dd>
              </div>
              {subscription.status === "trialing" && subscription.trialEndsAt && (
                <div>
                  <dt className="text-ink-muted">{s.current.trialEnds}</dt>
                  <dd className="font-semibold">
                    {formatDate(new Date(subscription.trialEndsAt))}{" "}
                    <span className="font-normal text-ink-muted">
                      ({s.current.daysLeft(Math.max(daysUntil(subscription.trialEndsAt), 0))})
                    </span>
                  </dd>
                </div>
              )}
              {subscription.status === "active" && subscription.currentPeriodEnd && (
                <div>
                  <dt className="text-ink-muted">{s.current.periodEnds}</dt>
                  <dd className="font-semibold">{formatDate(new Date(subscription.currentPeriodEnd))}</dd>
                </div>
              )}
              {bookingAddon && (
                <div>
                  <dt className="text-ink-muted">{s.current.addon}</dt>
                  <dd className="font-semibold">
                    {subscription.bookingAddonActive ? s.current.addonOn : s.current.addonOff}
                    <span className="ms-2 font-normal text-ink-muted">
                      {s.addonPrice(formatPrice(bookingAddon.monthlyPriceAgorot))}
                    </span>
                  </dd>
                </div>
              )}
            </dl>
            {subscription.status === "past_due" && <Alert tone="warning">{s.pastDue}</Alert>}
            {!open && <Alert tone="warning">{s.inactive}</Alert>}
            {subscription.cancelAtPeriodEnd && open && <Alert tone="info">{s.current.willCancel}</Alert>}
            {open && (
              <div className="flex flex-wrap gap-3 border-t border-line pt-4">
                {bookingAddon && (
                  <SubscriptionCommand
                    kind="addon"
                    value={subscription.bookingAddonActive ? "off" : "on"}
                    label={subscription.bookingAddonActive ? s.disableAddon : s.enableAddon}
                    variant="outline"
                  />
                )}
                {subscription.status !== "past_due" &&
                  (subscription.cancelAtPeriodEnd ? (
                    <SubscriptionCommand kind="cancel" value="off" label={s.resume} variant="secondary" />
                  ) : (
                    <SubscriptionCommand
                      kind="cancel"
                      value="on"
                      label={s.cancel}
                      confirmText={s.cancelConfirm}
                      variant="ghost"
                    />
                  ))}
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {subscription && open && (
        <section className="grid gap-3" aria-labelledby="plans-title">
          <h2 id="plans-title" className="text-lg font-semibold">
            {s.changePlan}
          </h2>
          <PlanChooser
            plans={plans}
            currentPlan={subscription.plan.code}
            listedCount={overview.listedCount}
          />
        </section>
      )}

      <p className="text-sm text-ink-muted">{s.commissionNote(commission)}</p>
    </div>
  );
}
