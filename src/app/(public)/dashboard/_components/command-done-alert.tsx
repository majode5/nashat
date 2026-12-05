import { Alert } from "@/components/ui";
import { getMessages } from "@/i18n";

/** Confirmation after a course command (the action redirects with ?done=<command>). */
export function CommandDoneAlert({ done }: { done: string | string[] | undefined }) {
  const t = getMessages().dashboard.courses.done;
  const messages: Record<string, string> = {
    unpublish: t.unpublished,
    archive: t.archived,
    delete: t.deleted,
  };
  const message = typeof done === "string" ? messages[done] : undefined;
  return message ? <Alert tone="success">{message}</Alert> : null;
}
