import { Banknote, Check, Phone, X } from "lucide-react";
import Link from "next/link";
import { Card, CardBody } from "@/components/ui";
import { getMessages } from "@/i18n";
import { formatDate, formatDateRange, formatPrice } from "@/utils/format";
import { instructorBookingActions } from "../domain/booking";
import type { InstructorBooking } from "../types";
import { BookingStatusBadge, PaymentStatusBadge } from "./booking-badges";
import { BookingCommandForm } from "./booking-command-form";

const t = getMessages().bookings;
const a = t.instructor.actions;

/** One registration in the instructor's list, with the decisions allowed now. */
export function InstructorBookingCard({
  booking,
  returnTo,
}: {
  booking: InstructorBooking;
  returnTo: string;
}) {
  const actions = instructorBookingActions(booking);
  const dueInPerson =
    booking.status === "confirmed" || booking.status === "pending"
      ? Math.max(booking.amountOfflineAgorot - booking.paidInPersonAgorot, 0)
      : 0;
  const awaitingOnline =
    booking.status === "pending" &&
    booking.paymentOption !== "cash" &&
    (booking.paymentStatus === "unpaid" || booking.paymentStatus === "pending");

  return (
    <Card>
      <CardBody className="grid gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid min-w-0 gap-1">
            <p className="text-lg font-bold">{t.instructor.childAge(booking.childName, booking.childAge)}</p>
            <Link
              href={`/dashboard/courses/${booking.course.id}`}
              className="text-sm text-ink-muted hover:text-ink hover:underline"
            >
              {booking.course.title} · {formatDateRange(booking.course.startDate, booking.course.endDate)}
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <BookingStatusBadge status={booking.status} />
            <PaymentStatusBadge status={booking.paymentStatus} />
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-ink-muted">{t.instructor.parent}</dt>
            <dd className="font-medium">{booking.parent.name}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">{t.instructor.phone}</dt>
            <dd>
              {booking.parent.phone ? (
                <a
                  href={`tel:${booking.parent.phone}`}
                  dir="ltr"
                  className="inline-flex items-center gap-1 font-medium text-primary-700 hover:underline"
                >
                  <Phone className="size-3.5" aria-hidden />
                  {booking.parent.phone}
                </a>
              ) : (
                "—"
              )}
            </dd>
          </div>
          <div>
            <dt className="text-ink-muted">{t.parent.option}</dt>
            <dd className="font-medium">{t.options[booking.paymentOption]}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">{t.instructor.price}</dt>
            <dd className="font-medium">{formatPrice(booking.priceAgorot)}</dd>
          </div>
          {booking.paidOnlineAgorot > 0 && (
            <div>
              <dt className="text-ink-muted">{t.instructor.paidOnline}</dt>
              <dd className="font-medium">{formatPrice(booking.paidOnlineAgorot)}</dd>
            </div>
          )}
          {booking.paidInPersonAgorot > 0 && (
            <div>
              <dt className="text-ink-muted">{t.instructor.paidInPerson}</dt>
              <dd className="font-medium">{formatPrice(booking.paidInPersonAgorot)}</dd>
            </div>
          )}
          {dueInPerson > 0 && (
            <div>
              <dt className="text-ink-muted">{t.instructor.dueInPerson}</dt>
              <dd className="font-medium">{formatPrice(dueInPerson)}</dd>
            </div>
          )}
          {booking.refundedAgorot > 0 && (
            <div>
              <dt className="text-ink-muted">{t.instructor.refunded}</dt>
              <dd className="font-medium">{formatPrice(booking.refundedAgorot)}</dd>
            </div>
          )}
        </dl>

        {booking.parentNotes && (
          <div className="grid gap-1 rounded-lg bg-neutral-50 px-3 py-2 text-sm">
            <p className="text-ink-muted">{t.instructor.notes}</p>
            <p className="whitespace-pre-line">{booking.parentNotes}</p>
          </div>
        )}
        {awaitingOnline && <p className="text-sm text-ink-muted">{t.instructor.awaitingPayment}</p>}
        {booking.cancelReason && (booking.status === "canceled" || booking.status === "rejected") && (
          <p className="text-sm text-ink-muted">
            {booking.cancelReason === "payment_expired" || booking.cancelReason === "course_ended"
              ? t.parent.cancelReasons[booking.cancelReason]
              : t.parent.reason(booking.cancelReason)}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-xs text-ink-subtle">
            {t.instructor.receivedOn(formatDate(new Date(booking.createdAt)))} ·{" "}
            {t.instructor.commission(formatPrice(booking.commissionAgorot))}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {actions.confirm && (
              <BookingCommandForm
                bookingId={booking.id}
                command="confirm"
                label={a.confirm}
                question={a.confirmQuestion}
                variant="primary"
                icon={<Check />}
                returnTo={returnTo}
              />
            )}
            {(actions.recordCash || actions.recordBalance) && (
              <BookingCommandForm
                bookingId={booking.id}
                command="record_payment"
                label={
                  actions.recordCash
                    ? a.recordCash(formatPrice(booking.amountOfflineAgorot))
                    : a.recordBalance(formatPrice(booking.amountOfflineAgorot))
                }
                question={a.recordQuestion}
                icon={<Banknote />}
                returnTo={returnTo}
              />
            )}
            {actions.reject && (
              <BookingCommandForm
                bookingId={booking.id}
                command="reject"
                label={a.reject}
                question={a.rejectQuestion}
                variant="ghost"
                icon={<X />}
                withReason
                returnTo={returnTo}
              />
            )}
            {actions.cancel && !actions.reject && (
              <BookingCommandForm
                bookingId={booking.id}
                command="cancel"
                label={a.cancel}
                question={a.cancelQuestion}
                variant="danger"
                withReason
                refundMax={booking.paidOnlineAgorot > 0 ? formatPrice(booking.paidOnlineAgorot) : undefined}
                returnTo={returnTo}
              />
            )}
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
