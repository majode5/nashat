import Link from "next/link";
import { Lock } from "lucide-react";
import { Badge } from "@/components/ui";
import { getMessages } from "@/i18n";
import { formatDateTime } from "@/utils/format";
import { messagePreview, messagesBasePath } from "../domain/messaging";
import type { ConversationSummary, MessagingRole } from "../types";

const t = getMessages().messaging;

/** The caller's conversations, newest first; unread ones are highlighted. */
export function ConversationList({
  conversations,
  role,
}: {
  conversations: readonly ConversationSummary[];
  role: MessagingRole;
}) {
  const base = messagesBasePath(role);
  return (
    <ul className="grid gap-2">
      {conversations.map((c) => (
        <li key={c.id}>
          <Link
            href={`${base}/${c.id}`}
            className={`grid min-w-0 gap-1 rounded-xl border p-4 transition-colors hover:border-primary-300 ${
              c.unread ? "border-primary-200 bg-primary-50/60" : "border-line bg-surface"
            }`}
          >
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className={`min-w-0 truncate ${c.unread ? "font-bold" : "font-semibold"}`}>
                {c.otherName}
              </span>
              <span className="flex items-center gap-2 text-xs text-ink-muted">
                {c.isLocked && <Lock className="size-3.5" aria-label={t.locked} />}
                {c.unread && <Badge tone="primary">{t.unread}</Badge>}
                {c.lastMessageAt && <span>{formatDateTime(c.lastMessageAt)}</span>}
              </span>
            </span>
            <span className="text-sm text-ink-muted">
              {c.courseTitle ? t.about(c.courseTitle) : t.general}
            </span>
            {c.lastMessagePreview && (
              <span className="truncate text-sm">
                {c.lastMessageFromMe && <span className="text-ink-muted">{t.you}: </span>}
                {messagePreview(c.lastMessagePreview)}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
