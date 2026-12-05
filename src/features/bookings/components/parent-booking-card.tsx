import Link from "next/link";
import { Card, CardBody } from "@/components/ui";
import { getMessages } from "@/i18n";
import { formatClockTime, formatDate, formatDateRange, formatPrice } from "@/utils/format";
import { parentBookingActions } from "../domain/booking";
import type { ParentBooking } from "../types";
import { BookingStatusBadge, PaymentStatusBadge } from "./booking-badges";
import { CancelBookingButton, PayBookingButtons } from "./parent-booking-actions";

const t = getMessages().bookings;

/** Explains the booking's state to the parent in one sentence, when useful. */
function statusNote(booking: ParentBooking): string | null {
  if (booking.status === "canceled") {
    if (booking.cancelReason === "payment_expired" || booking.cancelReason === "course_ended") {
      return t.parent.cancelReasons[booking.cancelReason];
    }
    const by = booking.canceledByRole ? t.parent.canceledBy[booking.canceledByRole] : null;
    return [by, booking.cancelReason ? t.parent.reason(booking.cancelReason) : null]
      .filter(Boolean)
      .join(" ");
  }
  if (booking.status === "rejected") {
    return [t.parent.rejected, booking.cancelReason ? t.parent.reason(booking.cancelReason) : null]
      .filter(Boolean)
      .join(" ");
  }
  if (booking.status === "pending" && booking.paymentOption === "cash") return t.parent.waitingForInstructor;
  if (booking.status === "pending" && booking.holdExpiresAt) {
    return t.parent.payBy(formatClockTime(booking.holdExpiresAt));
  }
  return null;
}

/** One booking in the parent's list (`detailed` adds amounts and notes). */
export function ParentBookingCard({
  booking,
  now,
  detailed = false,
}: {
  booking: ParentBooking;
  now: Date;
  detailed?: boolean;
}) {
  const actions = parentBookingActions(
    { ...booking, holdExpiresAt: booking.holdExpiresAt ? new Date(booking.holdExpiresAt) : null },
    now,
  );
  const note = statusNote(booking);
  const dueInPerson =
    booking.status === "confirmed" || booking.status === "pending"
      ? Math.max(booking.amountOfflineAgorot - booking.paidInPersonAgorot, 0)
      : 0;

  return (
    <Card>
      <CardBody className="grid gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid min-w-0 gap-1">
            <Link href={`/courses/${booking.course.id}`} className="text-lg font-bold hover:underline">
              {booking.course.title}
            </Link>
            <p className="text-sm text-ink-muted">
              {t.parent.child}: <span className="font-medium text-ink">{booking.childName}</span>
              {booking.instructor.name && <> · {booking.instructor.name}</>}
              {booking.cityName && <> · {booking.cityName}</>}
            </p>
            <p className="text-sm text-ink-muted">
              {formatDateRange(booking.course.startDate, booking.course.endDate)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <BookingStatusBadge status={booking.status} />
            <PaymentStatusBadge status={booking.paymentStatus} />
          </div>
        </div>

        {note && <p className="rounded-lg bg-neutral-50 px-3 py-2 text-sm">{note}</p>}
        {booking.refundPending && <p className="text-sm text-info">{t.parent.refundPending}</p>}

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-ink-muted">{t.parent.option}</dt>
            <dd className="font-medium">{t.options[booking.paymentOption]}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">{t.parent.price}</dt>
            <dd className="font-medium">{formatPrice(booking.priceAgorot)}</dd>
          </div>
          {booking.paidOnlineAgorot > 0 && (
            <div>
              <dt className="text-ink-muted">{t.parent.paidOnline}</dt>
              <dd className="font-medium">{formatPrice(booking.paidOnlineAgorot)}</dd>
            </div>
          )}
          {booking.paidInPersonAgorot > 0 && (
            <div>
              <dt className="text-ink-muted">{t.parent.paidInPerson}</dt>
              <dd className="font-medium">{formatPrice(booking.paidInPersonAgorot)}</dd>
            </div>
          )}
          {dueInPerson > 0 && (
            <div>
              <dt className="text-ink-muted">{t.parent.dueInPerson}</dt>
              <dd className="font-medium">{formatPrice(dueInPerson)}</dd>
            </div>
          )}
          {booking.refundedAgorot > 0 && (
            <div>
              <dt className="text-ink-muted">{t.parent.refunded}</dt>
              <dd className="font-medium">{formatPrice(booking.refundedAgorot)}</dd>
            </div>
          )}
        </dl>

        {detailed && booking.parentNotes && (
          <div className="grid gap-1 text-sm">
            <p className="text-ink-muted">{t.parent.notes}</p>
            <p className="whitespace-pre-line">{booking.parentNotes}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-xs text-ink-subtle">
            {t.parent.bookedOn(formatDate(new Date(booking.createdAt)))}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {actions.pay && <PayBookingButtons bookingId={booking.id} />}
            {actions.cancel && <CancelBookingButton bookingId={booking.id} />}
            {!detailed && (
              <Link
                href={`/account/bookings/${booking.id}`}
                className="text-sm font-medium text-primary-700 underline-offset-4 hover:underline"
              >
                {t.parent.details}
              </Link>
            )}
          </div>
        </div>
        {detailed && booking.status === "confirmed" && (
          <p className="text-sm text-ink-muted">{t.parent.cancelConfirmedHint}</p>
        )}
      </CardBody>
    </Card>
  );
}
