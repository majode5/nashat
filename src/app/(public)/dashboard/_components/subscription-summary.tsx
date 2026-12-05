import { Badge, Card, CardBody, LinkButton } from "@/components/ui";
import { TRIAL_ENDING_SOON_DAYS, daysUntil, type SubscriptionOverview } from "@/features/subscriptions";
import { getMessages } from "@/i18n";
import { formatDate } from "@/utils/format";

const statusTone = {
  trialing: "info",
  active: "success",
  past_due: "warning",
  canceled: "neutral",
  expired: "neutral",
} as const;

/** Plan, trial countdown and plan usage — shown on the overview page. */
export function SubscriptionSummary({ overview }: { overview: SubscriptionOverview }) {
  const t = getMessages().dashboard;
  const s = t.subscription;
  const subscription = overview.subscription;

  if (!subscription) {
    return (
      <Card>
        <CardBody className="grid gap-3">
          <h2 className="text-lg font-semibold">{s.current.title}</h2>
          <p className="text-ink-muted">{t.overview.noSubscription}</p>
          {overview.trial.enabled && overview.instructorApproved && (
            <div>
              <LinkButton href="/dashboard/subscription">{t.overview.startTrialCta}</LinkButton>
            </div>
          )}
        </CardBody>
      </Card>
    );
  }

  const days =
    subscription.status === "trialing" && subscription.trialEndsAt
      ? daysUntil(subscription.trialEndsAt)
      : null;
  const max = subscription.plan.maxActiveCourses;
  return (
    <Card>
      <CardBody className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">{s.current.title}</h2>
          <Badge tone={statusTone[subscription.status]} size="md">
            {s.statuses[subscription.status]}
          </Badge>
        </div>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink-muted">{s.current.plan}</dt>
            <dd className="font-semibold">{subscription.plan.name}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">{s.current.usage}</dt>
            <dd className="font-semibold">{t.overview.usage(overview.listedCount, max)}</dd>
          </div>
          {subscription.trialEndsAt && subscription.status === "trialing" && (
            <div>
              <dt className="text-ink-muted">{s.current.trialEnds}</dt>
              <dd className="font-semibold">
                {formatDate(new Date(subscription.trialEndsAt))}
                {days !== null && (
                  <span className="ms-2 font-normal text-ink-muted">
                    ({s.current.daysLeft(Math.max(days, 0))})
                  </span>
                )}
              </dd>
            </div>
          )}
        </dl>
        {max !== null && (
          <div
            className="h-2 overflow-hidden rounded-full bg-neutral-100"
            role="progressbar"
            aria-label={s.current.usage}
            aria-valuemin={0}
            aria-valuemax={max}
            aria-valuenow={overview.listedCount}
          >
            <div
              className="h-full rounded-full bg-primary-600"
              style={{ width: `${Math.min(100, (overview.listedCount / max) * 100)}%` }}
            />
          </div>
        )}
        {days !== null && days <= TRIAL_ENDING_SOON_DAYS && (
          <p className="text-sm text-warning">{s.current.endingSoon}</p>
        )}
        {subscription.status === "past_due" && <p className="text-sm text-warning">{s.pastDue}</p>}
        <div>
          <LinkButton href="/dashboard/subscription" variant="outline" size="sm">
            {t.nav.subscription}
          </LinkButton>
        </div>
      </CardBody>
    </Card>
  );
}
