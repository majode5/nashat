import { ClipboardList } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/ui";
import {
  AdminCommandForm,
  AdminPageHeader,
  AdminPagination,
  AdminSearchForm,
  DoneAlert,
  FilterTabs,
  adminCancelBookingAction,
  adminHref,
} from "@/features/administration";
import { ADMIN_BOOKING_TABS, getAdminBookings, type AdminBookingTab } from "@/features/administration/server";
import { BookingStatusBadge, PaymentStatusBadge, type BookingPaymentStatus } from "@/features/bookings";
import { getMessages } from "@/i18n";
import { formatDate, formatPrice } from "@/utils/format";
import { currentHref, pageParam, param, type SearchParams } from "../_lib/params";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.bookings.title };

const TABS = Object.keys(ADMIN_BOOKING_TABS) as AdminBookingTab[];

export default async function AdminBookingsPage({ searchParams }: { searchParams: SearchParams }) {
  const messages = getMessages();
  const t = messages.admin;
  const b = t.bookings;
  const params = await searchParams;
  const tab: AdminBookingTab = (TABS as string[]).includes(param(params.tab))
    ? (param(params.tab) as AdminBookingTab)
    : "active";
  const q = param(params.q);
  const result = await getAdminBookings({ tab, q, page: pageParam(params.page) });
  const returnTo = currentHref("/admin/bookings", params);
  const tabLabels: Record<AdminBookingTab, string> = {
    active: messages.bookings.instructor.tabs.confirmed,
    completed: messages.bookings.statuses.completed,
    closed: messages.bookings.instructor.tabs.closed,
    all: t.common.all,
  };

  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader title={b.title} subtitle={b.subtitle} />
      <DoneAlert done={params.done} messages={b.done} />
      <FilterTabs
        label={b.title}
        current={tab}
        tabs={TABS.map((value) => ({
          value,
          label: tabLabels[value],
          href: adminHref("/admin/bookings", { tab: value, q }),
        }))}
      />
      <AdminSearchForm action="/admin/bookings" q={q} keep={{ tab }} placeholder={b.searchPlaceholder} />

      {result.items.length === 0 ? (
        <EmptyState icon={ClipboardList} title={t.common.empty} />
      ) : (
        <ul className="grid gap-3">
          {result.items.map((booking) => {
            const open = booking.status === "pending" || booking.status === "confirmed";
            const refundable = booking.paidOnlineAgorot - booking.refundedAgorot;
            return (
              <li key={booking.id} className="grid gap-2 rounded-xl border border-line bg-surface p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/courses/${booking.courseId}`} className="font-semibold hover:underline">
                    {booking.courseTitle}
                  </Link>
                  <BookingStatusBadge status={booking.status} />
                  <PaymentStatusBadge status={booking.paymentStatus as BookingPaymentStatus} />
                </div>
                <p className="text-sm text-ink-muted">
                  {b.columns.child}: {booking.childName} · {b.columns.parent}: {booking.parentName} ·{" "}
                  {booking.instructorName}
                </p>
                <p className="text-xs text-ink-subtle">
                  {formatPrice(booking.priceAgorot)} · {messages.bookings.options[booking.paymentOption]}
                  {booking.paidOnlineAgorot > 0 &&
                    ` · ${messages.bookings.parent.paidOnline}: ${formatPrice(booking.paidOnlineAgorot)}`}
                  {" · "}
                  {formatDate(new Date(booking.createdAt))}
                </p>
                {open && (
                  <div>
                    <AdminCommandForm
                      action={adminCancelBookingAction}
                      hidden={{ bookingId: booking.id, returnTo }}
                      label={b.cancel}
                      question={b.cancelQuestion}
                      variant="danger"
                      fields={refundable > 0 ? ["reasonOptional", "refund"] : ["reasonOptional"]}
                      labels={{
                        refund: messages.bookings.instructor.actions.refund,
                        reason: messages.bookings.instructor.actions.reason,
                      }}
                      hints={{
                        refund: messages.bookings.instructor.actions.refundHint(formatPrice(refundable)),
                      }}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <AdminPagination
        page={result.page}
        total={result.total}
        pageSize={result.pageSize}
        hrefFor={(page) => adminHref("/admin/bookings", { tab, q, page })}
      />
    </div>
  );
}
