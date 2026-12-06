import "server-only";
import { localize } from "@/i18n/localize";
import type { DbExecutor } from "@/lib/db";
import { resolveMediaUrl } from "@/lib/media";
import type { LocalizedText } from "@/types/common";
import {
  isBookingPaymentStatus,
  isBookingStatus,
  isPaymentOption,
  isUnavailableReason,
  type PaymentOption,
} from "../domain/booking";
import type { BookingAvailability, InstructorBooking, ParentBooking } from "../types";

/**
 * Bookings. Reads run as the signed-in user (RLS: parents see their own
 * bookings, instructors the bookings of their courses). Every write goes
 * through a SECURITY DEFINER function (create_booking, confirm_booking, …).
 */

export async function getAvailability(tx: DbExecutor, courseId: string): Promise<BookingAvailability> {
  const [row] = await tx.query<{
    o: {
      available: boolean;
      reason: string | null;
      options: string[];
      price_agorot: number | null;
      deposit_agorot: number | null;
      seats_left: number;
      hold_minutes: number;
    };
  }>("select public.course_booking_options($1) as o", [courseId]);
  const o = row!.o;
  return {
    available: o.available,
    reason: isUnavailableReason(o.reason) ? o.reason : o.available ? null : "not_listed",
    options: o.options.filter(isPaymentOption),
    priceAgorot: o.price_agorot,
    depositAgorot: o.deposit_agorot,
    seatsLeft: o.seats_left,
    holdMinutes: o.hold_minutes,
  };
}

/** The caller's children with an active booking in the course, if any. */
export async function bookedChildIds(tx: DbExecutor, courseId: string): Promise<Set<string>> {
  const rows = await tx.query<{ child_id: string }>(
    `select child_id from public.bookings
      where course_id = $1 and parent_id = auth.uid() and status in ('pending', 'confirmed')`,
    [courseId],
  );
  return new Set(rows.map((row) => row.child_id));
}

export async function createBooking(
  tx: DbExecutor,
  input: {
    courseId: string;
    childId: string;
    option: PaymentOption;
    notes: string | null;
    idempotencyKey: string;
  },
): Promise<string> {
  const [row] = await tx.query<{ id: string }>("select public.create_booking($1, $2, $3, $4, $5) as id", [
    input.courseId,
    input.childId,
    input.option,
    input.notes,
    input.idempotencyKey,
  ]);
  return row!.id;
}

// --- Reads ---------------------------------------------------------------------

const BOOKING_COLUMNS = `
  b.id, b.status, b.payment_status, b.payment_option, b.course_price_agorot, b.deposit_agorot,
  b.amount_online_agorot, b.amount_offline_agorot, b.commission_agorot, b.created_at, b.cancel_reason,
  b.canceled_by_role, b.parent_notes, ch.first_name as child_name, ch.birth_date as child_birth_date,
  c.id as course_id, c.title as course_title, c.start_date, c.end_date, c.cover_image_path,
  coalesce((select sum(p.amount_agorot) from public.payments p
             where p.booking_id = b.id and p.status = 'succeeded' and p.provider <> 'cash'), 0)::int as paid_online,
  coalesce((select sum(p.amount_agorot) from public.payments p
             where p.booking_id = b.id and p.status = 'succeeded' and p.provider = 'cash'), 0)::int as paid_in_person,
  coalesce((select sum(r.amount_agorot) from public.refunds r
             where r.booking_id = b.id and r.status = 'succeeded'), 0)::int as refunded,
  exists (select 1 from public.refunds r where r.booking_id = b.id and r.status = 'processing') as refund_pending`;

interface BookingRow {
  id: string;
  status: string;
  payment_status: string;
  payment_option: string;
  course_price_agorot: number;
  deposit_agorot: number | null;
  amount_online_agorot: number;
  amount_offline_agorot: number;
  commission_agorot: number;
  created_at: string | Date;
  cancel_reason: string | null;
  canceled_by_role: "parent" | "instructor" | "admin" | null;
  parent_notes: string | null;
  child_name: string;
  child_birth_date: string;
  course_id: string;
  course_title: string | null;
  start_date: string;
  end_date: string;
  cover_image_path: string | null;
  paid_online: number;
  paid_in_person: number;
  refunded: number;
  refund_pending: boolean;
}

function common(row: BookingRow) {
  return {
    id: row.id,
    status: isBookingStatus(row.status) ? row.status : "pending",
    paymentStatus: isBookingPaymentStatus(row.payment_status) ? row.payment_status : "unpaid",
    paymentOption: isPaymentOption(row.payment_option) ? row.payment_option : "cash",
    priceAgorot: row.course_price_agorot,
    depositAgorot: row.deposit_agorot,
    amountOnlineAgorot: row.amount_online_agorot,
    amountOfflineAgorot: row.amount_offline_agorot,
    paidOnlineAgorot: row.paid_online - row.refunded,
    refundedAgorot: row.refunded,
    paidInPersonAgorot: row.paid_in_person,
    createdAt: new Date(row.created_at).toISOString(),
    cancelReason: row.cancel_reason,
    canceledByRole: row.canceled_by_role,
    childName: row.child_name,
    course: {
      id: row.course_id,
      title: row.course_title ?? "",
      startDate: row.start_date,
      endDate: row.end_date,
      coverUrl: resolveMediaUrl(row.cover_image_path),
    },
  } as const;
}

const holdExpiry = (row: BookingRow, holdMinutes: number) =>
  row.status === "pending" &&
  row.payment_option !== "cash" &&
  ["unpaid", "pending"].includes(row.payment_status)
    ? new Date(new Date(row.created_at).getTime() + holdMinutes * 60_000).toISOString()
    : null;

export async function listParentBookings(
  tx: DbExecutor,
  holdMinutes: number,
  bookingId?: string,
): Promise<ParentBooking[]> {
  const rows = await tx.query<
    BookingRow & {
      instructor_id: string;
      instructor_name: string;
      instructor_slug: string | null;
      city_name: LocalizedText | null;
    }
  >(
    `select ${BOOKING_COLUMNS}, b.instructor_id, coalesce(ip.display_name, '') as instructor_name, ip.slug as instructor_slug,
            loc.name as city_name
       from public.bookings b
       join public.children ch on ch.id = b.child_id
       join public.courses c on c.id = b.course_id
       left join public.instructor_profiles ip on ip.user_id = b.instructor_id
       left join public.locations loc on loc.id = c.location_id
      where b.parent_id = auth.uid() and ($1::uuid is null or b.id = $1::uuid)
      order by b.created_at desc`,
    [bookingId ?? null],
  );
  return rows.map((row) => ({
    ...common(row),
    holdExpiresAt: holdExpiry(row, holdMinutes),
    instructor: { id: row.instructor_id, name: row.instructor_name, slug: row.instructor_slug },
    cityName: row.city_name ? localize(row.city_name) : "",
    parentNotes: row.parent_notes,
    refundPending: row.refund_pending,
  }));
}

export async function listInstructorBookings(
  tx: DbExecutor,
  instructorId: string,
  filter: { courseId?: string; bookingId?: string } = {},
): Promise<InstructorBooking[]> {
  const rows = await tx.query<
    BookingRow & { child_age: number; parent_name: string; parent_phone: string | null }
  >(
    `select ${BOOKING_COLUMNS},
            extract(year from age(greatest(c.start_date, public.today_il()), ch.birth_date))::int as child_age,
            u.full_name as parent_name, u.phone as parent_phone
       from public.bookings b
       join public.children ch on ch.id = b.child_id
       join public.courses c on c.id = b.course_id
       join public.users u on u.id = b.parent_id
      where b.instructor_id = $1
        and ($2::uuid is null or b.course_id = $2::uuid)
        and ($3::uuid is null or b.id = $3::uuid)
      order by (b.status = 'pending') desc, b.created_at desc`,
    [instructorId, filter.courseId ?? null, filter.bookingId ?? null],
  );
  return rows.map((row) => ({
    ...common(row),
    childAge: row.child_age,
    parent: { name: row.parent_name, phone: row.parent_phone },
    parentNotes: row.parent_notes,
    commissionAgorot: row.commission_agorot,
  }));
}

/** The instructor's courses that have bookings (for the course filter). */
export async function instructorBookedCourses(
  tx: DbExecutor,
  instructorId: string,
): Promise<{ id: string; title: string; count: number }[]> {
  const rows = await tx.query<{ id: string; title: string | null; count: number }>(
    `select c.id, c.title, count(b.id)::int as count
       from public.courses c join public.bookings b on b.course_id = c.id
      where c.instructor_id = $1
      group by c.id, c.title
      order by max(b.created_at) desc`,
    [instructorId],
  );
  return rows.map((row) => ({ id: row.id, title: row.title ?? "", count: row.count }));
}

// --- Decisions -----------------------------------------------------------------

export async function confirmBooking(tx: DbExecutor, bookingId: string): Promise<void> {
  await tx.query("select public.confirm_booking($1)", [bookingId]);
}

export async function rejectBooking(tx: DbExecutor, bookingId: string, reason: string | null): Promise<void> {
  await tx.query("select public.reject_booking($1, $2)", [bookingId, reason]);
}

/** Returns the refund to execute with the payment provider, if one was opened. */
export async function cancelBooking(
  tx: DbExecutor,
  bookingId: string,
  reason: string | null,
  refundAgorot: number | null,
): Promise<string | null> {
  const [row] = await tx.query<{ refund: string | null }>(
    "select public.cancel_booking($1, $2, $3) as refund",
    [bookingId, reason, refundAgorot],
  );
  return row?.refund ?? null;
}

export async function recordOfflinePayment(tx: DbExecutor, bookingId: string): Promise<void> {
  await tx.query("select public.record_offline_payment($1)", [bookingId]);
}

/** Active bookings per course of the instructor (dashboard). */
/** pending = cash bookings awaiting the instructor's decision (online ones wait on the parent's payment). */
export async function countActiveBookings(
  tx: DbExecutor,
  instructorId: string,
): Promise<{ pending: number; confirmed: number }> {
  const [row] = await tx.query<{ pending: number; confirmed: number }>(
    `select count(*) filter (where status = 'pending' and payment_option = 'cash')::int as pending,
            count(*) filter (where status = 'confirmed')::int as confirmed
       from public.bookings where instructor_id = $1`,
    [instructorId],
  );
  return { pending: row?.pending ?? 0, confirmed: row?.confirmed ?? 0 };
}
