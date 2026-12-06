import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ConversationView, messagesBasePath } from "@/features/messaging";
import { getMyConversation } from "@/features/messaging/server";
import { getMessages } from "@/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().messaging.title };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ConversationPage({ params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await params;
  if (!UUID.test(conversationId)) notFound();
  const thread = await getMyConversation(conversationId, `/dashboard/messages/${conversationId}`);
  if (!thread) notFound();
  // Each role reads its conversations in its own area.
  if (thread.role !== "instructor") redirect(`${messagesBasePath(thread.role)}/${thread.id}`);
  return <ConversationView thread={thread} />;
}
