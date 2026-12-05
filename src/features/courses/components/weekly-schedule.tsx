import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";
import { formatDayOfWeek } from "@/utils/format";
import { slotDurationMinutes, type ScheduleSlot } from "../domain/schedule";

export interface WeeklyScheduleProps {
  slots: readonly ScheduleSlot[];
  className?: string;
}

/** Weekly meetings: day, time range and duration. */
export function WeeklySchedule({ slots, className }: WeeklyScheduleProps) {
  const t = getMessages();
  if (slots.length === 0) return <p className="text-ink-muted">{t.course.scheduleEmpty}</p>;

  return (
    <ul className={cn("grid gap-2", className)}>
      {slots.map((slot) => (
        <li
          key={`${slot.day}-${slot.start}`}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg bg-neutral-50 px-4 py-2.5"
        >
          <span className="font-semibold">{formatDayOfWeek(slot.day)}</span>
          <span className="flex items-center gap-3 text-ink-muted">
            <span dir="ltr" className="font-medium text-ink tabular-nums">
              {slot.start}–{slot.end}
            </span>
            <span className="text-sm">{t.common.minutesCount(slotDurationMinutes(slot))}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
