import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MessagesInbox, messagesBasePath } from "@/features/messaging";
import { getMyConversations } from "@/features/messaging/server";
import { getMessages } from "@/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().messaging.title };

export default async function MessagesPage() {
  const { role, conversations } = await getMyConversations("/dashboard/messages");
  if (role !== "instructor") redirect(messagesBasePath(role));
  return <MessagesInbox role="instructor" conversations={conversations} />;
}
