import { ChevronRight, Lock, LockOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, BidiText, Card, CardBody } from "@/components/ui";
import { AdminCommandForm, AdminPageHeader, DoneAlert } from "@/features/administration";
import { conversationLockAction, flagLabels, moderateMessageAction } from "@/features/messaging";
import { getConversationForModeration } from "@/features/messaging/server";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";
import { formatDateTime } from "@/utils/format";
import type { SearchParams } from "../../_lib/params";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.moderation.context };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AdminConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ conversationId: string }>;
  searchParams: SearchParams;
}) {
  const t = getMessages().admin.moderation;
  const m = getMessages().messaging;
  const { conversationId } = await params;
  if (!UUID.test(conversationId)) notFound();
  const conversation = await getConversationForModeration(conversationId);
  if (!conversation) notFound();
  const query = await searchParams;
  const returnTo = `/admin/messages/${conversation.id}`;

  return (
    <div className="grid grid-cols-1 gap-6">
      <Link
        href="/admin/messages"
        className="flex w-fit items-center gap-1 text-sm text-ink-muted hover:text-ink hover:underline"
      >
        <ChevronRight className="size-4" aria-hidden />
        {t.messagesTitle}
      </Link>
      <AdminPageHeader
        title={`${conversation.parentName} ↔ ${conversation.instructorName}`}
        subtitle={conversation.courseTitle ? m.about(conversation.courseTitle) : m.general}
      />
      <DoneAlert done={query.done} messages={t.messageDone} />
      <div className="flex flex-wrap items-center gap-2">
        {conversation.isLocked && <Badge tone="danger">{t.lockedBadge}</Badge>}
        <AdminCommandForm
          action={conversationLockAction}
          hidden={{
            conversationId: conversation.id,
            action: conversation.isLocked ? "unlock" : "lock",
            returnTo,
          }}
          label={conversation.isLocked ? t.unlock : t.lock}
          question={conversation.isLocked ? t.unlockQuestion : t.lockQuestion}
          variant={conversation.isLocked ? "outline" : "danger"}
          icon={conversation.isLocked ? <LockOpen className="size-4" /> : <Lock className="size-4" />}
          fields={conversation.isLocked ? ["reasonOptional"] : ["reason"]}
        />
      </div>
      <Card>
        <CardBody>
          <ol className="grid gap-3">
            {conversation.messages.map((message) => (
              <li
                key={message.id}
                className={cn(
                  "grid min-w-0 gap-1 rounded-xl border p-3",
                  message.status === "flagged" && "border-warning bg-warning-soft/40",
                  message.status === "hidden" && "border-danger/40 bg-danger-soft/30",
                  message.status === "visible" && "border-line",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                  <span className="font-semibold text-ink">{message.senderName}</span>
                  <span>{formatDateTime(message.createdAt)}</span>
                </div>
                <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
                  <BidiText text={message.body} />
                </p>
                {message.flags.length > 0 && (
                  <p className="text-xs text-warning">{t.detected(flagLabels(message.flags))}</p>
                )}
                {message.status !== "visible" && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {message.status === "hidden" ? <Badge tone="danger">{m.hidden}</Badge> : null}
                    {message.status === "flagged" &&
                      (["approve", "hide"] as const).map((action) => (
                        <AdminCommandForm
                          key={action}
                          action={moderateMessageAction}
                          hidden={{ messageId: message.id, action, returnTo }}
                          label={t.messageActions[action]}
                          question={t.messageQuestions[action]}
                          variant={action === "hide" ? "danger" : "outline"}
                          fields={["reasonOptional"]}
                        />
                      ))}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </CardBody>
      </Card>
    </div>
  );
}
