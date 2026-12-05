import { Badge } from "@/components/ui";
import { getMessages } from "@/i18n";
import { COURSE_STATUS_TONES, type CourseStatus } from "../domain/course-status";

/** Localized, color-coded course status label. */
export function CourseStatusBadge({ status, className }: { status: CourseStatus; className?: string }) {
  return (
    <Badge tone={COURSE_STATUS_TONES[status]} className={className}>
      {getMessages().courseStatus[status]}
    </Badge>
  );
}
