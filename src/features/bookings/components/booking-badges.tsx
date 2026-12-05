import { Badge, type BadgeTone } from "@/components/ui";
import { getMessages } from "@/i18n";
import type { BookingPaymentStatus, BookingStatus } from "../domain/booking";

const STATUS_TONES: Record<BookingStatus, BadgeTone> = {
  pending: "warning",
  confirmed: "success",
  rejected: "danger",
  canceled: "neutral",
  completed: "info",
};

const PAYMENT_TONES: Record<BookingPaymentStatus, BadgeTone> = {
  unpaid: "neutral",
  pending: "warning",
  deposit_paid: "primary",
  paid: "success",
  partially_refunded: "info",
  refunded: "info",
};

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return (
    <Badge tone={STATUS_TONES[status]} size="md">
      {getMessages().bookings.statuses[status]}
    </Badge>
  );
}

export function PaymentStatusBadge({ status }: { status: BookingPaymentStatus }) {
  return <Badge tone={PAYMENT_TONES[status]}>{getMessages().bookings.paymentStatuses[status]}</Badge>;
}
