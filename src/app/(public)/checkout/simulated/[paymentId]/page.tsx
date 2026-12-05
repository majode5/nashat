import { FlaskConical } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/layout";
import { Alert, Badge, Card, CardBody } from "@/components/ui";
import { SimulatedCheckoutForm } from "@/features/payments";
import { getSimulatedCheckout } from "@/features/payments/server";
import { getMessages } from "@/i18n";
import { formatPrice } from "@/utils/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().payments.checkout.title, robots: { index: false } };

/**
 * The SIMULATED provider's hosted payment page. A real provider's page lives
 * on the provider's own site; this one exists for development and demos.
 */
export default async function SimulatedCheckoutPage({ params }: { params: Promise<{ paymentId: string }> }) {
  const t = getMessages();
  const c = t.payments.checkout;
  const { paymentId } = await params;
  const checkout = await getSimulatedCheckout(paymentId);
  if (!checkout) notFound();

  return (
    <Container className="grid max-w-xl gap-6 py-10">
      <header className="grid gap-2">
        <Badge tone="warning" size="md" className="w-fit">
          <FlaskConical aria-hidden />
          {c.simulatedBadge}
        </Badge>
        <h1 className="text-2xl font-bold sm:text-3xl">{c.title}</h1>
      </header>
      <Alert tone="info">{c.simulatedNotice}</Alert>
      <Card>
        <CardBody className="grid gap-5">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <dt className="text-ink-muted">{c.amount}</dt>
            <dd className="text-xl font-bold">
              {formatPrice(checkout.amountAgorot)}{" "}
              <span className="text-sm font-normal text-ink-muted">({c.kinds[checkout.kind]})</span>
            </dd>
            <dt className="text-ink-muted">{c.course}</dt>
            <dd className="font-medium">
              {checkout.courseTitle} · {checkout.instructorName}
            </dd>
            <dt className="text-ink-muted">{c.child}</dt>
            <dd className="font-medium">{checkout.childName}</dd>
            <dt className="text-ink-muted">{c.method}</dt>
            <dd className="font-medium">{t.bookings.methods[checkout.method]}</dd>
          </dl>
          {checkout.status === "pending" ? (
            <SimulatedCheckoutForm paymentId={checkout.paymentId} />
          ) : (
            <div className="grid gap-2">
              <p className="text-sm">{c.notPending}</p>
              <Link
                href={`/account/bookings/${checkout.bookingId}`}
                className="w-fit font-medium text-primary-700 underline-offset-4 hover:underline"
              >
                {c.backToBooking}
              </Link>
            </div>
          )}
        </CardBody>
      </Card>
    </Container>
  );
}
