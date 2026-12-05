import { Wallet } from "lucide-react";
import { Card, CardBody, EmptyState } from "@/components/ui";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";
import { formatDate, formatPrice } from "@/utils/format";
import type { LedgerEntryView, LedgerTotals } from "../repositories/payments.repository";

const t = getMessages().payments.finance;

/** Ledger debits are stored negative; shown as positive amounts (never "-0"). */
const debit = (agorot: number) => (agorot === 0 ? 0 : -agorot);

function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "strong";
}) {
  return (
    <Card>
      <CardBody className="grid gap-1">
        <p className="text-sm text-ink-muted">{label}</p>
        <p className={cn("text-2xl font-bold", tone === "strong" && "text-primary-800")} dir="ltr">
          {value}
        </p>
        {hint && <p className="text-xs text-ink-subtle">{hint}</p>}
      </CardBody>
    </Card>
  );
}

/** The instructor's ledger summary and latest entries. */
export function FinanceOverview({
  totals,
  cashCollectedAgorot,
  entries,
}: {
  totals: LedgerTotals;
  cashCollectedAgorot: number;
  entries: LedgerEntryView[];
}) {
  const balanceLabel = totals.balance > 0 ? t.balanceOwed : totals.balance < 0 ? t.balanceDue : t.balanceZero;
  return (
    <div className="grid gap-8">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Stat
          label={balanceLabel}
          value={formatPrice(Math.abs(totals.balance))}
          hint={t.payoutsNote}
          tone="strong"
        />
        <Stat label={t.onlinePayments} value={formatPrice(totals.onlinePayments)} />
        <Stat
          label={t.commissions}
          value={formatPrice(debit(totals.commissions + totals.commissionReversals))}
        />
        <Stat label={t.refunds} value={formatPrice(debit(totals.refunds))} />
        <Stat label={t.payouts} value={formatPrice(debit(totals.payouts))} />
        <Stat label={t.cash} value={formatPrice(cashCollectedAgorot)} hint={t.cashHint} />
      </section>

      <section className="grid gap-3">
        <h2 className="text-lg font-bold">{t.entries}</h2>
        {entries.length === 0 ? (
          <EmptyState icon={Wallet} title={t.empty} />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[32rem] text-sm">
              <thead className="bg-neutral-50 text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">
                    {t.date}
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-start font-medium">
                    {t.description}
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-end font-medium">
                    {t.amount}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-4 py-2.5 whitespace-nowrap text-ink-muted">
                      {formatDate(new Date(entry.createdAt))}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-medium">{t.entryTypes[entry.type]}</span>
                      {entry.courseTitle && (
                        <span className="text-ink-muted">
                          {" "}
                          · {entry.courseTitle}
                          {entry.childName && ` (${entry.childName})`}
                        </span>
                      )}
                    </td>
                    <td
                      className={cn(
                        "px-4 py-2.5 text-end font-medium whitespace-nowrap",
                        entry.amountAgorot < 0 ? "text-danger" : "text-success",
                      )}
                      dir="ltr"
                    >
                      {formatPrice(entry.amountAgorot)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
