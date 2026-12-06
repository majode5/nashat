import type { IsoDate, UUID } from "@/types/common";
import type { Agorot } from "@/utils/money";
import type { BookingPaymentStatus, BookingStatus, PaymentOption, UnavailableReason } from "./domain/booking";

/** Whether (and how) a course can be booked right now. */
export interface BookingAvailability {
  available: boolean;
  reason: UnavailableReason | null;
  /** Payment options offered (online ones only when online payment is configured). */
  options: PaymentOption[];
  priceAgorot: Agorot | null;
  depositAgorot: Agorot | null;
  seatsLeft: number;
  holdMinutes: number;
}

/** A child as offered in the booking form. */
export interface BookableChild {
  id: UUID;
  firstName: string;
  age: number;
  eligible: boolean;
  alreadyBooked: boolean;
}

interface BookingCommon {
  id: UUID;
  status: BookingStatus;
  paymentStatus: BookingPaymentStatus;
  paymentOption: PaymentOption;
  priceAgorot: Agorot;
  depositAgorot: Agorot | null;
  amountOnlineAgorot: Agorot;
  amountOfflineAgorot: Agorot;
  /** Succeeded online payments minus succeeded refunds. */
  paidOnlineAgorot: Agorot;
  refundedAgorot: Agorot;
  paidInPersonAgorot: Agorot;
  createdAt: string;
  cancelReason: string | null;
  canceledByRole: "parent" | "instructor" | "admin" | null;
  childName: string;
  course: { id: UUID; title: string; startDate: IsoDate; endDate: IsoDate; coverUrl: string | null };
}

/** A booking as its parent sees it. */
export interface ParentBooking extends BookingCommon {
  /** When the seat stops being held (unpaid online bookings only). */
  holdExpiresAt: string | null;
  instructor: { id: UUID; name: string; slug: string | null };
  cityName: string;
  parentNotes: string | null;
  /** A refund that is still being processed. */
  refundPending: boolean;
}

/** A booking as the course's instructor sees it (data minimisation: name, age, phone). */
export interface InstructorBooking extends BookingCommon {
  childAge: number;
  parent: { name: string; phone: string | null };
  parentNotes: string | null;
  commissionAgorot: Agorot;
}

export interface BookingFormData {
  course: {
    id: UUID;
    title: string;
    startDate: IsoDate;
    minAge: number;
    maxAge: number;
    instructorName: string;
  };
  availability: BookingAvailability;
  children: BookableChild[];
  phone: string | null;
  isDemo: boolean;
}
