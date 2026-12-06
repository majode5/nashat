import { EyeOff, ShieldAlert } from "lucide-react";
import { BidiText } from "@/components/ui";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/format";
import { messageNotice } from "../domain/messaging";
import type { ThreadMessage } from "../types";

const t = getMessages().messaging;

/** Flag reasons of a held message, in words ("رقم هاتف، رابط"). */
export function flagLabels(flags: readonly string[]): string {
  return flags.map((flag) => t.flags[flag] ?? flag).join("، ");
}

/** Messages of one conversation as chat bubbles (own messages on the start side). */
export function MessageThread({ messages }: { messages: readonly ThreadMessage[] }) {
  return (
    <ol className="grid gap-3" aria-label={t.title}>
      {messages.map((m) => {
        const notice = messageNotice(m);
        return (
          <li key={m.id} className={cn("flex", m.mine ? "justify-start" : "justify-end")}>
            <div
              className={cn(
                "grid max-w-[85%] min-w-0 gap-1 rounded-2xl px-4 py-2.5",
                m.mine ? "bg-primary-50 text-ink" : "border border-line bg-surface",
                notice && "border border-dashed border-warning bg-warning-soft/40",
              )}
            >
              <span className="text-xs font-semibold text-ink-muted">{m.mine ? t.you : m.senderName}</span>
              <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
                <BidiText text={m.body} />
              </p>
              {notice === "held" && (
                <p className="flex items-start gap-1.5 text-xs text-warning">
                  <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  <span>
                    {t.held}
                    {m.flags.length > 0 && <> ({flagLabels(m.flags)})</>}
                  </span>
                </p>
              )}
              {notice === "hidden" && (
                <p className="flex items-start gap-1.5 text-xs text-danger">
                  <EyeOff className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  <span>{t.hidden}</span>
                </p>
              )}
              <time dateTime={m.createdAt} className="text-[11px] text-ink-muted">
                {formatDateTime(m.createdAt)}
              </time>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
