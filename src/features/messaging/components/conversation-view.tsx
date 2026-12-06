import { ChevronRight, Lock } from "lucide-react";
import Link from "next/link";
import { Alert, Card, CardBody } from "@/components/ui";
import { getMessages } from "@/i18n";
import { messagesBasePath } from "../domain/messaging";
import type { ConversationThread } from "../types";
import { AutoRefresh } from "./auto-refresh";
import { MessageComposer } from "./message-composer";
import { MessageThread } from "./message-thread";

const t = getMessages().messaging;

/** One conversation for a participant: header, messages, reply box (or the locked notice). */
export function ConversationView({ thread }: { thread: ConversationThread }) {
  const base = messagesBasePath(thread.role);
  const otherHref =
    thread.role === "parent" && thread.instructorSlug ? `/instructors/${thread.instructorSlug}` : null;
  return (
    <div className="grid grid-cols-1 gap-5">
      <Link
        href={base}
        className="flex w-fit items-center gap-1 text-sm text-ink-muted hover:text-ink hover:underline"
      >
        <ChevronRight className="size-4" aria-hidden />
        {t.backToList}
      </Link>
      <header className="grid min-w-0 gap-1">
        <h1 className="text-2xl font-bold break-words">
          {otherHref ? (
            <Link href={otherHref} className="hover:underline">
              {thread.otherName}
            </Link>
          ) : (
            thread.otherName
          )}
        </h1>
        <p className="text-sm text-ink-muted">
          {thread.courseId && thread.courseTitle ? (
            <Link href={`/courses/${thread.courseId}`} className="hover:underline">
              {t.about(thread.courseTitle)}
            </Link>
          ) : (
            t.general
          )}
        </p>
      </header>
      <Card>
        <CardBody className="grid gap-5">
          {thread.messages.length > 0 ? (
            <MessageThread messages={thread.messages} />
          ) : (
            <p className="text-ink-muted">{t.empty}</p>
          )}
          {thread.isLocked ? (
            <Alert tone="warning">
              <span className="flex items-start gap-2">
                <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
                {t.locked}
              </span>
            </Alert>
          ) : (
            <div className="border-t border-line pt-4">
              <MessageComposer conversationId={thread.id} />
            </div>
          )}
        </CardBody>
      </Card>
      <p className="text-xs text-ink-subtle">{t.autoRefresh}</p>
      <AutoRefresh />
    </div>
  );
}
