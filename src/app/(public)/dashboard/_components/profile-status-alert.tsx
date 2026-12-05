import { Alert } from "@/components/ui";
import type { InstructorStatus } from "@/features/instructors";
import { getMessages } from "@/i18n";

/** Explains why courses can't be published while the instructor isn't approved. */
export function ProfileStatusAlert({ status, reason }: { status: InstructorStatus; reason?: string | null }) {
  const t = getMessages();
  if (status === "approved") return null;
  const text = {
    pending: t.dashboard.overview.profilePending,
    rejected: t.dashboard.overview.profileRejected,
    suspended: t.dashboard.overview.profileSuspended,
  }[status];
  return (
    <Alert tone={status === "pending" ? "warning" : "danger"} title={text}>
      {reason && <p>{t.account.instructor.reason(reason)}</p>}
    </Alert>
  );
}
