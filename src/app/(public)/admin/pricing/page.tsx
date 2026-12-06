import type { Metadata } from "next";
import { Alert, Badge, Card, CardBody } from "@/components/ui";
import { AddonForm, AdminPageHeader, PlanForm } from "@/features/administration";
import { getAdminPricing } from "@/features/administration/server";
import { getMessages } from "@/i18n";
import { localize } from "@/i18n/localize";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.pricing.title };

export default async function AdminPricingPage() {
  const t = getMessages().admin;
  const p = t.pricing;
  const { plans, addons } = await getAdminPricing();
  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader title={p.title} subtitle={p.subtitle} />
      <Alert tone="info">{p.note}</Alert>
      <section className="grid gap-4">
        <h2 className="text-lg font-semibold">{p.plans}</h2>
        {plans.map((plan) => (
          <Card key={plan.id}>
            <CardBody className="grid gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">{localize(plan.name)}</h3>
                <Badge tone="neutral">
                  <span dir="ltr">{plan.code}</span>
                </Badge>
                <span className="text-sm text-ink-muted">
                  {t.overview.stats.paying}: {plan.subscribers}
                </span>
              </div>
              <PlanForm plan={plan} />
            </CardBody>
          </Card>
        ))}
      </section>
      <section className="grid gap-4">
        <h2 className="text-lg font-semibold">{p.addon}</h2>
        {addons.map((addon) => (
          <Card key={addon.id}>
            <CardBody className="grid gap-4">
              <h3 className="font-semibold">{localize(addon.name)}</h3>
              <AddonForm addon={addon} />
            </CardBody>
          </Card>
        ))}
      </section>
    </div>
  );
}
