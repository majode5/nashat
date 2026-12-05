import { LinkButton } from "@/components/ui";
import { getMessages } from "@/i18n";
import type { BookingAvailability } from "../types";

const t = getMessages().bookings;

/**
 * Booking box on the course page. Rendered only when booking through the
 * platform is possible (or the course is full); otherwise the page shows the
 * instructor's contact options alone — no inactive buttons.
 */
export function BookingCta({
  courseId,
  availability,
  viewerRole,
}: {
  courseId: string;
  availability: BookingAvailability;
  /** Role of the signed-in visitor, or null for guests. */
  viewerRole: "parent" | "instructor" | "admin" | null;
}) {
  if (!availability.available) {
    return availability.reason === "full" ? (
      <p className="rounded-lg bg-neutral-50 px-3 py-2.5 text-sm font-medium">{t.unavailable.full}</p>
    ) : null;
  }
  const methods = availability.options.map((option) => t.options[option]).join(" · ");
  return (
    <div className="grid gap-3">
      {viewerRole === null || viewerRole === "parent" ? (
        <LinkButton href={`/courses/${courseId}/book`} size="lg" fullWidth>
          {t.cta.book}
        </LinkButton>
      ) : (
        <p className="rounded-lg bg-neutral-50 px-3 py-2.5 text-sm">{t.cta.parentsOnly}</p>
      )}
      <p className="text-sm text-ink-muted">
        <span className="font-medium text-ink">{t.cta.options}</span> {methods}
      </p>
      {viewerRole === null && <p className="text-xs text-ink-subtle">{t.cta.signInHint}</p>}
    </div>
  );
}
