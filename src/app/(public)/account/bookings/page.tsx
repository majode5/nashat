import { ClipboardList } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState, LinkButton } from "@/components/ui";
import { requireUser } from "@/features/authentication/server";
import { ParentBookingCard } from "@/features/bookings";
import { getMyBookings } from "@/features/bookings/server";
import { getMessages } from "@/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().bookings.parent.title };

export default async function MyBookingsPage() {
  const t = getMessages().bookings.parent;
  await requireUser({ roles: ["parent"], next: "/account/bookings" });
  const bookings = await getMyBookings();
  const now = new Date();

  return (
    <div className="grid gap-6">
      <header className="grid gap-1">
        <h1 className="text-2xl font-bold sm:text-3xl">{t.title}</h1>
        <p className="text-ink-muted">{t.subtitle}</p>
      </header>
      {bookings.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={t.empty}
          action={
            <LinkButton href="/courses" variant="secondary">
              {t.browse}
            </LinkButton>
          }
        />
      ) : (
        <div className="grid gap-4">
          {bookings.map((booking) => (
            <ParentBookingCard key={booking.id} booking={booking} now={now} />
          ))}
        </div>
      )}
    </div>
  );
}
