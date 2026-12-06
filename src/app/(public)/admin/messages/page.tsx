import { Check, EyeOff, MessagesSquare, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Alert, BidiText, EmptyState } from "@/components/ui";
import { AdminCommandForm, AdminPageHeader, DoneAlert } from "@/features/administration";
import { flagLabels, moderateMessageAction } from "@/features/messaging";
import { getHeldMessages } from "@/features/messaging/server";
import { getMessages } from "@/i18n";
import { formatDateTime } from "@/utils/format";
import type { SearchParams } from "../_lib/params";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.moderation.messagesTitle };

export default async function AdminMessagesPage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages().admin.moderation;
  const params = await searchParams;
  const held = await getHeldMessages();

  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader title={t.messagesTitle} subtitle={t.messagesSubtitle} />
      <DoneAlert done={params.done} messages={t.messageDone} />
      <Alert tone="info">
        <span className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t.privacy}
        </span>
      </Alert>
      {held.length === 0 ? (
        <EmptyState icon={MessagesSquare} title={t.noHeld} />
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {held.map((message) => (
            <li key={message.id} className="grid min-w-0 gap-3 rounded-xl border border-line bg-surface p-4">
              <div className="grid gap-0.5">
                <p className="text-sm font-semibold break-words">
                  {t.from(message.senderName, message.recipientName)}
                </p>
                <p className="text-xs text-ink-subtle">
                  {message.courseTitle ? `${message.courseTitle} · ` : ""}
                  {formatDateTime(message.createdAt)}
                </p>
              </div>
              <p className="rounded-lg bg-neutral-50 px-3 py-2 leading-relaxed break-words whitespace-pre-wrap">
                <BidiText text={message.body} />
              </p>
              <p className="text-sm text-warning">{t.detected(flagLabels(message.flags))}</p>
              <div className="flex flex-wrap items-center gap-2">
                <AdminCommandForm
                  action={moderateMessageAction}
                  hidden={{ messageId: message.id, action: "approve", returnTo: "/admin/messages" }}
                  label={t.messageActions.approve}
                  question={t.messageQuestions.approve}
                  icon={<Check className="size-4" />}
                  fields={["reasonOptional"]}
                />
                <AdminCommandForm
                  action={moderateMessageAction}
                  hidden={{ messageId: message.id, action: "hide", returnTo: "/admin/messages" }}
                  label={t.messageActions.hide}
                  question={t.messageQuestions.hide}
                  variant="danger"
                  icon={<EyeOff className="size-4" />}
                  fields={["reasonOptional"]}
                />
                <Link
                  href={`/admin/messages/${message.conversationId}`}
                  className="text-sm font-medium text-primary-700 hover:underline"
                >
                  {t.context}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
