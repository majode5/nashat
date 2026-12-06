import { CalendarRange, Hash, MapPin, Users, UsersRound, type LucideIcon } from "lucide-react";
import { getMessages } from "@/i18n";
import { formatAgeRange, formatDateRange } from "@/utils/format";
import type { CourseDetails } from "../types";

interface Fact {
  icon: LucideIcon;
  label: string;
  value: string;
  detail?: string | null;
}

/** Key facts of a course as a definition list (details page). */
export function CourseFacts({ course }: { course: CourseDetails }) {
  const t = getMessages();
  const facts: Fact[] = [
    { icon: CalendarRange, label: t.course.dates, value: formatDateRange(course.startDate, course.endDate) },
    { icon: Hash, label: t.course.sessions, value: t.common.sessionsCount(course.sessionsCount) },
    { icon: Users, label: t.course.ages, value: formatAgeRange(course.minAge, course.maxAge) },
    {
      icon: MapPin,
      label: t.course.venue,
      value:
        course.venueName && !course.venueName.includes(course.location.name)
          ? `${course.venueName}، ${course.location.name}`
          : (course.venueName ?? course.location.name),
      detail: course.venueAddress,
    },
    { icon: UsersRound, label: t.course.capacity, value: t.course.capacityValue(course.capacity) },
  ];

  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {facts.map(({ icon: Icon, label, value, detail }) => (
        // dt/dd sit directly in the group (valid <dl>); the icon is decoration inside <dt>.
        <div key={label} className="relative grid min-h-10 content-center gap-0.5 ps-13">
          <dt className="text-sm text-ink-muted">
            <span className="absolute start-0 top-0 flex size-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
              <Icon className="size-5" aria-hidden />
            </span>
            {label}
          </dt>
          <dd className="font-semibold">{value}</dd>
          {detail && <dd className="text-sm text-ink-muted">{detail}</dd>}
        </div>
      ))}
    </dl>
  );
}
