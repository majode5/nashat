import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert } from "@/components/ui";
import { requireUser } from "@/features/authentication/server";
import { ParentBookingCard } from "@/features/bookings";
import { getMyBooking } from "@/features/bookings/server";
import { getMessages } from "@/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().bookings.parent.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function MyBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ bookingId: string }>;
  searchParams: SearchParams;
}) {
  const t = getMessages().bookings.parent;
  const { bookingId } = await params;
  await requireUser({ roles: ["parent"], next: `/account/bookings/${bookingId}` });
  const booking = await getMyBooking(bookingId);
  if (!booking) notFound();
  const query = await searchParams;

  // Return-page hints only; the booking itself always shows the recorded state.
  const done = query.done === "booked" || query.done === "canceled" ? t.done[query.done] : null;
  const payment =
    query.payment === "success" && booking.status === "confirmed"
      ? { tone: "success" as const, text: t.payment.success }
      : query.payment === "failed" && booking.status === "pending"
        ? { tone: "danger" as const, text: t.payment.failed }
        : query.payment === "error"
          ? { tone: "danger" as const, text: t.payment.error }
          : query.payment === "late"
            ? { tone: "info" as const, text: t.payment.late }
            : null;

  return (
    <div className="grid gap-6">
      <Link
        href="/account/bookings"
        className="flex w-fit items-center gap-1 text-sm text-ink-muted hover:text-ink hover:underline"
      >
        <ChevronRight className="size-4" aria-hidden />
        {t.backToList}
      </Link>
      {done && <Alert tone="success">{done}</Alert>}
      {payment && <Alert tone={payment.tone}>{payment.text}</Alert>}
      <ParentBookingCard booking={booking} now={new Date()} detailed />
    </div>
  );
}
