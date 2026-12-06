import "server-only";
import type { DbExecutor } from "@/lib/db";
import type {
  AdminConversation,
  ConversationSummary,
  ConversationThread,
  HeldMessage,
  ModerationStatus,
  SendResult,
} from "../types";

/**
 * Conversations and messages. Reads run under RLS (participants only; held
 * messages only for their sender); writes go through the database functions
 * of migration 20261211000100 (start_conversation, send_message, …).
 */

const OTHER_NAME = `case when c.parent_id = $1 then coalesce(ip.display_name, iu.full_name) else pu.full_name end`;
const MY_LAST_READ = `case when c.parent_id = $1 then c.parent_last_read_at else c.instructor_last_read_at end`;
const UNREAD = `exists (
  select 1 from public.messages m
   where m.conversation_id = c.id and m.sender_id <> $1 and m.moderation_status = 'visible'
     and m.created_at > coalesce(${MY_LAST_READ}, '-infinity'::timestamptz))`;

export async function listConversations(tx: DbExecutor, userId: string): Promise<ConversationSummary[]> {
  const rows = await tx.query<{
    id: string;
    other_name: string;
    course_id: string | null;
    course_title: string | null;
    last_message_at: string | null;
    last_body: string | null;
    last_mine: boolean | null;
    unread: boolean;
    is_locked: boolean;
  }>(
    `select c.id, ${OTHER_NAME} as other_name, c.course_id, co.title as course_title,
            coalesce(c.last_message_at, c.created_at) as last_message_at,
            lm.body as last_body, lm.sender_id = $1 as last_mine, ${UNREAD} as unread, c.is_locked
       from public.conversations c
       join public.users pu on pu.id = c.parent_id
       join public.users iu on iu.id = c.instructor_id
       left join public.instructor_profiles ip on ip.user_id = c.instructor_id
       left join public.courses co on co.id = c.course_id
       left join lateral (
         select m.body, m.sender_id from public.messages m
          where m.conversation_id = c.id order by m.created_at desc, m.id desc limit 1
       ) lm on true
      where c.parent_id = $1 or c.instructor_id = $1
      order by coalesce(c.last_message_at, c.created_at) desc
      limit 100`,
    [userId],
  );
  return rows.map((row) => ({
    id: row.id,
    otherName: row.other_name,
    courseId: row.course_id,
    courseTitle: row.course_title,
    lastMessageAt: row.last_message_at,
    lastMessagePreview: row.last_body,
    lastMessageFromMe: row.last_mine === true,
    unread: row.unread,
    isLocked: row.is_locked,
  }));
}

export async function countUnreadConversations(tx: DbExecutor, userId: string): Promise<number> {
  const [row] = await tx.query<{ count: number }>(
    `select count(*)::int as count from public.conversations c
      where (c.parent_id = $1 or c.instructor_id = $1) and ${UNREAD}`,
    [userId],
  );
  return row?.count ?? 0;
}

export async function getThread(
  tx: DbExecutor,
  conversationId: string,
  userId: string,
): Promise<ConversationThread | null> {
  const [c] = await tx.query<{
    id: string;
    parent_id: string;
    instructor_id: string;
    other_name: string;
    instructor_slug: string | null;
    course_id: string | null;
    course_title: string | null;
    is_locked: boolean;
  }>(
    `select c.id, c.parent_id, c.instructor_id, ${OTHER_NAME} as other_name,
            pi.slug as instructor_slug, c.course_id, co.title as course_title, c.is_locked
       from public.conversations c
       join public.users pu on pu.id = c.parent_id
       join public.users iu on iu.id = c.instructor_id
       left join public.instructor_profiles ip on ip.user_id = c.instructor_id
       left join public.public_instructor_profiles pi on pi.id = c.instructor_id
       left join public.courses co on co.id = c.course_id
      where c.id = $2 and (c.parent_id = $1 or c.instructor_id = $1)`,
    [userId, conversationId],
  );
  if (!c) return null;
  const messages = await tx.query<{
    id: string;
    sender_id: string;
    sender_name: string;
    body: string;
    moderation_status: ModerationStatus;
    flag_reasons: string[];
    created_at: string;
  }>(
    `select m.id, m.sender_id, coalesce(ip.display_name, u.full_name) as sender_name, m.body,
            m.moderation_status, m.flag_reasons, m.created_at
       from public.messages m
       join public.users u on u.id = m.sender_id
       left join public.instructor_profiles ip on ip.user_id = m.sender_id
      where m.conversation_id = $1
      order by m.created_at, m.id`,
    [conversationId],
  );
  return {
    id: c.id,
    role: c.parent_id === userId ? "parent" : "instructor",
    parentId: c.parent_id,
    instructorId: c.instructor_id,
    otherName: c.other_name,
    instructorSlug: c.instructor_slug,
    courseId: c.course_id,
    courseTitle: c.course_title,
    isLocked: c.is_locked,
    messages: messages.map((m) => ({
      id: m.id,
      mine: m.sender_id === userId,
      senderName: m.sender_name,
      body: m.body,
      status: m.moderation_status,
      flags: m.flag_reasons,
      createdAt: m.created_at,
    })),
  };
}

export async function startConversation(
  tx: DbExecutor,
  instructorId: string,
  courseId: string | null,
  body: string,
): Promise<string> {
  const [row] = await tx.query<{ id: string }>("select public.start_conversation($1, $2, $3) as id", [
    instructorId,
    courseId,
    body,
  ]);
  return row!.id;
}

export async function sendMessage(tx: DbExecutor, conversationId: string, body: string): Promise<SendResult> {
  const [row] = await tx.query<{ result: { message_id: string; status: ModerationStatus; flags: string[] } }>(
    "select public.send_message($1, $2) as result",
    [conversationId, body],
  );
  return { messageId: row!.result.message_id, status: row!.result.status, flags: row!.result.flags };
}

export async function markRead(tx: DbExecutor, conversationId: string): Promise<void> {
  await tx.query("select public.mark_conversation_read($1)", [conversationId]);
}

// --- Moderation (administrators) ---------------------------------------------------

export async function listHeldMessages(tx: DbExecutor): Promise<HeldMessage[]> {
  const rows = await tx.query<{
    id: string;
    conversation_id: string;
    body: string;
    flag_reasons: string[];
    created_at: string;
    sender_name: string;
    recipient_name: string;
    course_title: string | null;
    is_locked: boolean;
  }>(
    `select m.id, m.conversation_id, m.body, m.flag_reasons, m.created_at,
            case when m.sender_id = c.parent_id then pu.full_name else coalesce(ip.display_name, iu.full_name) end as sender_name,
            case when m.sender_id = c.parent_id then coalesce(ip.display_name, iu.full_name) else pu.full_name end as recipient_name,
            co.title as course_title, c.is_locked
       from public.messages m
       join public.conversations c on c.id = m.conversation_id
       join public.users pu on pu.id = c.parent_id
       join public.users iu on iu.id = c.instructor_id
       left join public.instructor_profiles ip on ip.user_id = c.instructor_id
       left join public.courses co on co.id = c.course_id
      where m.moderation_status = 'flagged'
      order by m.created_at
      limit 100`,
  );
  return rows.map((row) => ({
    id: row.id,
    conversationId: row.conversation_id,
    body: row.body,
    flags: row.flag_reasons,
    createdAt: row.created_at,
    senderName: row.sender_name,
    recipientName: row.recipient_name,
    courseTitle: row.course_title,
    isLocked: row.is_locked,
  }));
}

export async function countHeldMessages(tx: DbExecutor): Promise<number> {
  const [row] = await tx.query<{ count: number }>(
    "select count(*)::int as count from public.messages where moderation_status = 'flagged'",
  );
  return row?.count ?? 0;
}

export async function getAdminConversation(
  tx: DbExecutor,
  conversationId: string,
): Promise<AdminConversation | null> {
  const [c] = await tx.query<{
    id: string;
    parent_id: string;
    parent_name: string;
    instructor_name: string;
    course_title: string | null;
    is_locked: boolean;
  }>(
    `select c.id, c.parent_id, pu.full_name as parent_name, coalesce(ip.display_name, iu.full_name) as instructor_name,
            co.title as course_title, c.is_locked
       from public.conversations c
       join public.users pu on pu.id = c.parent_id
       join public.users iu on iu.id = c.instructor_id
       left join public.instructor_profiles ip on ip.user_id = c.instructor_id
       left join public.courses co on co.id = c.course_id
      where c.id = $1`,
    [conversationId],
  );
  if (!c) return null;
  const messages = await tx.query<{
    id: string;
    sender_id: string;
    body: string;
    moderation_status: ModerationStatus;
    flag_reasons: string[];
    moderated_at: string | null;
    created_at: string;
  }>(
    `select id, sender_id, body, moderation_status, flag_reasons, moderated_at, created_at
       from public.messages where conversation_id = $1 order by created_at, id`,
    [conversationId],
  );
  return {
    id: c.id,
    parentName: c.parent_name,
    instructorName: c.instructor_name,
    courseTitle: c.course_title,
    isLocked: c.is_locked,
    messages: messages.map((m) => {
      const fromParent = m.sender_id === c.parent_id;
      return {
        id: m.id,
        mine: false,
        senderRole: fromParent ? "parent" : "instructor",
        senderName: fromParent ? c.parent_name : c.instructor_name,
        body: m.body,
        status: m.moderation_status,
        flags: m.flag_reasons,
        moderatedAt: m.moderated_at,
        createdAt: m.created_at,
      };
    }),
  };
}

export async function moderateMessage(
  tx: DbExecutor,
  messageId: string,
  action: "approve" | "hide",
  reason: string | null,
): Promise<void> {
  await tx.query("select public.admin_moderate_message($1, $2, $3)", [messageId, action, reason]);
}

export async function setConversationLock(
  tx: DbExecutor,
  conversationId: string,
  locked: boolean,
  reason: string | null,
): Promise<void> {
  await tx.query("select public.admin_set_conversation_lock($1, $2, $3)", [conversationId, locked, reason]);
}
