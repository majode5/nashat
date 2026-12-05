import { ClipboardList } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Alert, EmptyState } from "@/components/ui";
import { requireUser } from "@/features/authentication/server";
import { InstructorBookingCard, bookingTab, type BookingTab } from "@/features/bookings";
import { getInstructorBookingCourses, getInstructorBookings } from "@/features/bookings/server";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().bookings.instructor.title };

const TABS: BookingTab[] = ["pending", "confirmed", "completed", "closed"];
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function href(tab: BookingTab, course: string | null): string {
  const query = new URLSearchParams();
  if (tab !== "pending") query.set("tab", tab);
  if (course) query.set("course", course);
  const search = query.toString();
  return `/dashboard/bookings${search ? `?${search}` : ""}`;
}

const chip = (active: boolean) =>
  cn(
    "flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium whitespace-nowrap",
    active
      ? "border-primary-600 bg-primary-50 text-primary-800"
      : "border-line text-ink-muted hover:bg-neutral-50",
  );

export default async function DashboardBookingsPage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages().bookings.instructor;
  await requireUser({ roles: ["instructor"], next: "/dashboard/bookings" });
  const params = await searchParams;
  const tab: BookingTab = TABS.includes(params.tab as BookingTab) ? (params.tab as BookingTab) : "pending";
  const courses = await getInstructorBookingCourses();
  const course =
    typeof params.course === "string" && courses.some((c) => c.id === params.course) ? params.course : null;
  const bookings = await getInstructorBookings(course ?? undefined);
  const visible = bookings.filter((booking) => bookingTab(booking.status) === tab);
  const done =
    typeof params.done === "string" && params.done in t.done
      ? t.done[params.done as keyof typeof t.done]
      : null;

  return (
    <div className="grid grid-cols-1 gap-6">
      <header className="grid gap-1">
        <h1 className="text-2xl font-bold sm:text-3xl">{t.title}</h1>
        <p className="text-ink-muted">{t.subtitle}</p>
      </header>

      {done && <Alert tone={params.done === "refund_failed" ? "warning" : "success"}>{done}</Alert>}

      {courses.length > 1 && (
        <nav aria-label={t.allCourses}>
          <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            <li className="shrink-0">
              <Link
                href={href(tab, null)}
                aria-current={course === null ? "page" : undefined}
                className={chip(course === null)}
              >
                {t.allCourses}
              </Link>
            </li>
            {courses.map((c) => (
              <li key={c.id} className="shrink-0">
                <Link
                  href={href(tab, c.id)}
                  aria-current={course === c.id ? "page" : undefined}
                  className={chip(course === c.id)}
                >
                  {c.title}
                  <span className="text-xs tabular-nums opacity-75">{c.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <nav aria-label={t.title}>
        <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {TABS.map((key) => (
            <li key={key} className="shrink-0">
              <Link
                href={href(key, course)}
                aria-current={key === tab ? "page" : undefined}
                className={chip(key === tab)}
              >
                {t.tabs[key]}
                <span className="text-xs tabular-nums opacity-75">
                  {bookings.filter((booking) => bookingTab(booking.status) === key).length}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {visible.length > 0 ? (
        <div className="grid gap-4">
          {visible.map((booking) => (
            <InstructorBookingCard key={booking.id} booking={booking} returnTo={href(tab, course)} />
          ))}
        </div>
      ) : (
        <EmptyState icon={ClipboardList} title={bookings.length === 0 && !course ? t.emptyAll : t.empty} />
      )}
    </div>
  );
}
