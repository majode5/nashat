import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, CardBody } from "@/components/ui";
import {
  AdminCommandForm,
  AdminPageHeader,
  DemoBadge,
  DoneAlert,
  StatCard,
  balanceActions,
  instructorPaymentAction,
  payoutAction,
  refundCommandAction,
} from "@/features/administration";
import { getAdminFinance } from "@/features/administration/server";
import { getMessages } from "@/i18n";
import { formatDate, formatDateRange, formatPrice } from "@/utils/format";
import type { SearchParams } from "../_lib/params";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.finance.title };

export default async function AdminFinancePage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages().admin;
  const f = t.finance;
  const params = await searchParams;
  const { totals, balances, refunds, settlements } = await getAdminFinance();
  const owedTo = balances.filter((b) => b.balanceAgorot > 0).reduce((sum, b) => sum + b.balanceAgorot, 0);
  const owedBy = balances.filter((b) => b.balanceAgorot < 0).reduce((sum, b) => sum - b.balanceAgorot, 0);
  const returnTo = "/admin/finance";

  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader title={f.title} subtitle={f.subtitle} />
      <DoneAlert done={params.done} messages={f.done} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label={f.totals.onlinePayments} value={formatPrice(totals.onlinePayments)} />
        <StatCard label={f.totals.commissions} value={formatPrice(totals.commissions)} tone="success" />
        <StatCard label={f.totals.refunds} value={formatPrice(totals.refunds)} />
        <StatCard label={f.totals.payouts} value={formatPrice(totals.payouts)} />
        <StatCard label={f.totals.owedToInstructors} value={formatPrice(owedTo)} />
        <StatCard
          label={f.totals.owedByInstructors}
          value={formatPrice(owedBy)}
          tone={owedBy > 0 ? "danger" : undefined}
        />
      </div>

      <Card>
        <CardBody className="grid gap-3">
          <h2 className="text-lg font-semibold">{f.refunds}</h2>
          <p className="text-sm text-ink-muted">{f.refundsHint}</p>
          {refunds.length === 0 ? (
            <p className="text-ink-muted">{f.noRefunds}</p>
          ) : (
            <ul className="grid gap-3">
              {refunds.map((refund) => (
                <li key={refund.id} className="grid gap-2 rounded-lg border border-line p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{formatPrice(refund.amountAgorot)}</span>
                    <Badge tone={refund.status === "failed" ? "danger" : "warning"}>
                      {f.refundStatuses[refund.status]}
                    </Badge>
                    <span className="text-sm text-ink-muted">{formatDate(new Date(refund.createdAt))}</span>
                  </div>
                  <p className="text-sm text-ink-muted">
                    {refund.courseTitle} · {refund.childName} · {refund.parentName}
                  </p>
                  {refund.failureReason && <p className="text-sm text-danger">{refund.failureReason}</p>}
                  <div className="flex flex-wrap gap-2">
                    {refund.status === "failed" && (
                      <AdminCommandForm
                        action={refundCommandAction}
                        hidden={{ refundId: refund.id, action: "retry", returnTo }}
                        label={f.retry}
                        question={f.retryQuestion}
                        variant="primary"
                      />
                    )}
                    <AdminCommandForm
                      action={refundCommandAction}
                      hidden={{ refundId: refund.id, action: "manual", returnTo }}
                      label={f.manual}
                      question={f.manualQuestion}
                      fields={["reference"]}
                      labels={{ reference: f.reference }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardBody className="grid gap-3">
          <h2 className="text-lg font-semibold">{f.balances}</h2>
          <p className="text-sm text-ink-muted">{f.balancesHint}</p>
          {balances.length === 0 ? (
            <p className="text-ink-muted">{f.noBalances}</p>
          ) : (
            <ul className="grid gap-3">
              {balances.map((balance) => {
                const actions = balanceActions(balance.balanceAgorot);
                const amount = formatPrice(Math.abs(balance.balanceAgorot));
                return (
                  <li key={balance.instructorId} className="grid gap-2 rounded-lg border border-line p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/admin/instructors/${balance.instructorId}`}
                          className="font-semibold hover:underline"
                        >
                          {balance.displayName}
                        </Link>
                        <DemoBadge show={balance.isDemo} />
                      </span>
                      <span className={balance.balanceAgorot < 0 ? "font-bold text-danger" : "font-bold"}>
                        {balance.balanceAgorot < 0 ? f.owes : f.owed}: {amount}
                      </span>
                    </div>
                    {balance.lastPayoutAt && (
                      <p className="text-xs text-ink-subtle">
                        {f.columns.lastPayout}: {formatDate(new Date(balance.lastPayoutAt))}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {actions.payout && (
                        <AdminCommandForm
                          action={payoutAction}
                          hidden={{ instructorId: balance.instructorId, returnTo }}
                          label={f.payout}
                          question={f.payoutQuestion(amount)}
                          variant="primary"
                          fields={["reference", "notes"]}
                          labels={{ reference: f.payoutReference, notes: f.payoutNotes }}
                        />
                      )}
                      {actions.receive && (
                        <AdminCommandForm
                          action={instructorPaymentAction}
                          hidden={{ instructorId: balance.instructorId, returnTo }}
                          label={f.receive}
                          question={f.receiveQuestion(amount)}
                          fields={["amount", "reference"]}
                          labels={{ amount: f.amount, reference: f.reference }}
                        />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardBody className="grid gap-3">
          <h2 className="text-lg font-semibold">{f.settlements}</h2>
          {settlements.length === 0 ? (
            <p className="text-ink-muted">{f.noSettlements}</p>
          ) : (
            <ul className="grid gap-2">
              {settlements.map((settlement) => (
                <li key={settlement.id} className="grid gap-1 rounded-lg border border-line p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{settlement.instructorName}</span>
                    <span className="font-bold">{formatPrice(settlement.netPayoutAgorot)}</span>
                  </div>
                  <p className="text-ink-muted">
                    {f.settlementColumns.period}:{" "}
                    {formatDateRange(settlement.periodStart, settlement.periodEnd)}
                    {settlement.paidAt && ` · ${formatDate(new Date(settlement.paidAt))}`}
                    {settlement.reference && ` · ${f.settlementColumns.reference}: ${settlement.reference}`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
