import type { DayOfWeek } from "@/utils/format";

/** Most weekly meetings a course can list (shared by the editor and its validator). */
export const MAX_WEEKLY_SLOTS = 14;

/** One weekly meeting: day (0 = Sunday) and "HH:MM" times. */
export interface ScheduleSlot {
  day: DayOfWeek;
  start: string;
  end: string;
}

const isDay = (value: unknown): value is DayOfWeek =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 6;
const isTime = (value: unknown): value is string => typeof value === "string" && /^\d{2}:\d{2}/.test(value);

/** Validates schedule JSON coming from the database; malformed entries are dropped. */
export function parseWeeklySchedule(value: unknown): ScheduleSlot[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (slot): slot is { day: DayOfWeek; start: string; end: string } =>
        typeof slot === "object" &&
        slot !== null &&
        isDay(slot.day) &&
        isTime(slot.start) &&
        isTime(slot.end),
    )
    .map(({ day, start, end }) => ({ day, start: start.slice(0, 5), end: end.slice(0, 5) }))
    .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
}

/** Length of one meeting in minutes. */
export function slotDurationMinutes(slot: ScheduleSlot): number {
  const toMinutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
  return toMinutes(slot.end) - toMinutes(slot.start);
}

/** Distinct meeting days in week order. */
export function scheduleDays(slots: readonly ScheduleSlot[]): DayOfWeek[] {
  return [...new Set(slots.map((slot) => slot.day))].sort((a, b) => a - b);
}

/** Seats state shown to parents. "limited" = at most 20% (min 3) seats left. */
export type SeatsState = "available" | "limited" | "full";

export function seatsState(seatsLeft: number, capacity: number, status?: string): SeatsState {
  if (status === "full" || seatsLeft <= 0) return "full";
  if (seatsLeft <= Math.max(3, Math.ceil(capacity * 0.2))) return "limited";
  return "available";
}

/** Average price of one meeting, rounded to whole agorot. */
export function pricePerSession(priceAgorot: number, sessionsCount: number): number | null {
  if (sessionsCount <= 0) return null;
  return Math.round(priceAgorot / sessionsCount);
}
