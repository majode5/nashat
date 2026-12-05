import type { Metadata } from "next";
import { requireUser } from "@/features/authentication/server";
import { FinanceOverview } from "@/features/payments";
import { getMyFinance } from "@/features/payments/server";
import { getMessages } from "@/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().payments.finance.title };

export default async function DashboardFinancePage() {
  const t = getMessages().payments.finance;
  await requireUser({ roles: ["instructor"], next: "/dashboard/finance" });
  const finance = await getMyFinance();

  return (
    <div className="grid gap-6">
      <header className="grid gap-1">
        <h1 className="text-2xl font-bold sm:text-3xl">{t.title}</h1>
        <p className="text-ink-muted">{t.subtitle}</p>
      </header>
      <FinanceOverview {...finance} />
    </div>
  );
}
