import { Badge, type BadgeTone } from "@/components/ui";
import { getMessages } from "@/i18n";
import { seatsState, type SeatsState } from "../domain/schedule";

const tones: Record<SeatsState, BadgeTone> = { available: "success", limited: "warning", full: "danger" };

export interface SeatsIndicatorProps {
  seatsLeft: number;
  capacity: number;
  status: string;
  size?: "sm" | "md";
}

/** "3 seats left" / "Full" badge, colored by urgency. */
export function SeatsIndicator({ seatsLeft, capacity, status, size = "sm" }: SeatsIndicatorProps) {
  const t = getMessages();
  const state = seatsState(seatsLeft, capacity, status);
  return (
    <Badge tone={tones[state]} size={size}>
      {state === "full" ? t.course.full : t.common.seatsLeft(seatsLeft)}
    </Badge>
  );
}
