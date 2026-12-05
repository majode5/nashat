import { randomUUID } from "node:crypto";
import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/layout";
import { Alert, Badge, Card, CardBody } from "@/components/ui";
import { BookingForm } from "@/features/bookings";
import { getBookingForm } from "@/features/bookings/server";
import { getMessages } from "@/i18n";
import { formatDate, formatPrice } from "@/utils/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().bookings.form.title, robots: { index: false } };

type Params = Promise<{ courseId: string }>;

export default async function BookCoursePage({ params }: { params: Params }) {
  const t = getMessages();
  const { courseId } = await params;
  const data = await getBookingForm(courseId);
  if (!data) notFound();
  const { course, availability } = data;

  return (
    <Container className="grid max-w-3xl gap-6 py-8 sm:py-10">
      <Link
        href={`/courses/${course.id}`}
        className="flex w-fit items-center gap-1 text-sm text-ink-muted hover:text-ink hover:underline"
      >
        <ChevronRight className="size-4" aria-hidden />
        {t.bookings.form.back}
      </Link>
      <header className="grid gap-2">
        <h1 className="text-2xl font-bold sm:text-3xl">{t.bookings.form.title}</h1>
        <div className="flex flex-wrap items-center gap-2 text-ink-muted">
          <span className="font-medium text-ink">{course.title}</span>
          <span>· {course.instructorName}</span>
          <span>· {t.bookings.form.startsOn(formatDate(course.startDate))}</span>
          {availability.priceAgorot !== null && <span>· {formatPrice(availability.priceAgorot)}</span>}
          {data.isDemo && <Badge tone="warning">{t.common.demoBadge}</Badge>}
        </div>
      </header>

      {availability.available ? (
        <Card>
          <CardBody>
            <BookingForm data={data} idempotencyKey={randomUUID()} addChildHref="/account/children" />
          </CardBody>
        </Card>
      ) : (
        <Alert tone="warning">{t.bookings.unavailable[availability.reason ?? "not_listed"]}</Alert>
      )}
    </Container>
  );
}
