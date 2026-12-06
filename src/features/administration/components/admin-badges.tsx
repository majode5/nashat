import { Badge, type BadgeTone } from "@/components/ui";
import { getMessages } from "@/i18n";
import type { InstructorStatus, UserRole } from "../domain/admin";

const t = getMessages().admin;

const INSTRUCTOR_TONES: Record<InstructorStatus, BadgeTone> = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
  suspended: "danger",
};

export function InstructorStatusBadge({ status }: { status: InstructorStatus }) {
  return <Badge tone={INSTRUCTOR_TONES[status]}>{t.instructors.statuses[status]}</Badge>;
}

export function AccountStatusBadge({ status }: { status: "active" | "suspended" }) {
  return <Badge tone={status === "active" ? "success" : "danger"}>{t.users.statuses[status]}</Badge>;
}

export function RoleBadge({ role }: { role: UserRole }) {
  const tone: Record<UserRole, BadgeTone> = { parent: "neutral", instructor: "primary", admin: "accent" };
  return <Badge tone={tone[role]}>{t.users.roles[role]}</Badge>;
}

export function ActiveBadge({ active }: { active: boolean }) {
  return <Badge tone={active ? "success" : "neutral"}>{active ? t.common.active : t.common.inactive}</Badge>;
}

export function DemoBadge({ show }: { show: boolean }) {
  return show ? <Badge tone="warning">{t.common.demo}</Badge> : null;
}
