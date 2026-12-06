import type { ReactNode } from "react";
import { Alert } from "@/components/ui";

/** Title, subtitle and optional actions of an admin page. */
export function AdminPageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="grid min-w-0 gap-1">
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Success message after a Server Action redirected with ?done=<key>. */
export function DoneAlert({
  done,
  messages,
}: {
  done: string | string[] | undefined;
  messages: Readonly<Record<string, string>>;
}) {
  const message = typeof done === "string" && Object.hasOwn(messages, done) ? messages[done] : undefined;
  if (!message) return null;
  const failed = done === "retry_failed" || done === "refund_failed";
  return <Alert tone={failed ? "warning" : "success"}>{message}</Alert>;
}

/** One number with its label. */
export function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: ReactNode;
  tone?: "danger" | "success";
}) {
  return (
    <div className="grid gap-1 rounded-xl border border-line bg-surface p-4">
      <span className="text-sm text-ink-muted">{label}</span>
      <span
        className={
          tone === "danger"
            ? "text-xl font-bold text-danger"
            : tone === "success"
              ? "text-xl font-bold text-success"
              : "text-xl font-bold"
        }
      >
        {value}
      </span>
    </div>
  );
}
