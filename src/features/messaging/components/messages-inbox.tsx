import { MessagesSquare } from "lucide-react";
import { EmptyState, LinkButton } from "@/components/ui";
import { getMessages } from "@/i18n";
import type { ConversationSummary, MessagingRole } from "../types";
import { AutoRefresh } from "./auto-refresh";
import { ConversationList } from "./conversation-list";

const t = getMessages().messaging;

/** The caller's conversations page body (parents and instructors). */
export function MessagesInbox({
  role,
  conversations,
}: {
  role: MessagingRole;
  conversations: readonly ConversationSummary[];
}) {
  return (
    <div className="grid grid-cols-1 gap-6">
      <header className="grid gap-1">
        <h1 className="text-2xl font-bold sm:text-3xl">{t.title}</h1>
        <p className="text-ink-muted">{t.subtitle}</p>
      </header>
      {conversations.length === 0 ? (
        <EmptyState
          icon={MessagesSquare}
          title={role === "parent" ? t.emptyParent : t.emptyInstructor}
          action={
            role === "parent" ? (
              <LinkButton href="/courses" variant="secondary">
                {t.browse}
              </LinkButton>
            ) : undefined
          }
        />
      ) : (
        <ConversationList conversations={conversations} role={role} />
      )}
      <AutoRefresh seconds={30} />
    </div>
  );
}
