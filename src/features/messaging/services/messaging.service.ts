import "server-only";
import { requireUser } from "@/features/authentication/server";
import { getMessages } from "@/i18n";
import { withScope, type DbExecutor } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { consumeRateLimit, type RateLimitRule } from "@/lib/rate-limit";
import * as repository from "../repositories/messaging.repository";
import type {
  AdminConversation,
  ConversationSummary,
  ConversationThread,
  HeldMessage,
  SendResult,
} from "../types";
import type {
  ConversationLockInput,
  ModerateMessageInput,
  SendMessageInput,
  StartConversationInput,
} from "../validators/messaging";

/**
 * Messaging use cases. The database functions enforce participation, locks,
 * moderation and contact restrictions; this layer checks the caller's role,
 * applies rate limits and maps error codes to Arabic messages.
 */
const t = getMessages().messaging.errors;
const admin = getMessages().admin.common;

export const MESSAGE_RATE_LIMIT: RateLimitRule = { name: "message:user", limit: 30, windowSeconds: 10 * 60 };
export const CONVERSATION_RATE_LIMIT: RateLimitRule = {
  name: "conversation:user",
  limit: 10,
  windowSeconds: 24 * 60 * 60,
};

export function mapMessagingError(error: unknown): AppError | null {
  const { code, message = "" } = (error ?? {}) as { code?: string; message?: string };
  const fail = (userMessage: string, field?: string) =>
    new AppError("BUSINESS_RULE_VIOLATION", message || "Messaging rule violation", {
      userMessage,
      details: field ? { fieldErrors: { [field]: userMessage } } : undefined,
      cause: error,
    });
  if (code === "42501") {
    return new AppError("FORBIDDEN", message, {
      userMessage: message === "parents_only" ? t.parentsOnly : admin.notAllowed,
    });
  }
  if (code === "P0002") return new AppError("NOT_FOUND", message, { userMessage: t.notFound });
  if (code !== "P0001") return null;
  if (message.startsWith("invalid_transition")) return fail(admin.invalidTransition);
  const known: Record<string, [string, string?]> = {
    message_empty: [t.empty, "body"],
    message_too_long: [t.tooLong, "body"],
    conversation_locked: [t.locked],
    recipient_unavailable: [t.unavailable],
    reason_required: [admin.reasonRequired, "reason"],
    unknown_action: [admin.generic],
  };
  const hit = known[message];
  return hit ? fail(hit[0], hit[1]) : null;
}

async function asUser<T>(userId: string, fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
  try {
    return await withScope({ kind: "user", userId }, fn);
  } catch (error) {
    throw mapMessagingError(error) ?? error;
  }
}

async function rateLimited(rule: RateLimitRule, userId: string): Promise<void> {
  if (!(await consumeRateLimit(rule, userId))) {
    throw new AppError("RATE_LIMITED", `Rate limit ${rule.name}`, { userMessage: t.rateLimited });
  }
}

// --- Parents and instructors ----------------------------------------------------

export async function getMyConversations(
  next: string,
): Promise<{ role: "parent" | "instructor"; conversations: ConversationSummary[] }> {
  const user = await requireUser({ roles: ["parent", "instructor"], next });
  const conversations = await asUser(user.id, (tx) => repository.listConversations(tx, user.id));
  return { role: user.role as "parent" | "instructor", conversations };
}

/** One conversation of the caller; opening it marks it read. */
export async function getMyConversation(
  conversationId: string,
  next: string,
): Promise<ConversationThread | null> {
  const user = await requireUser({ roles: ["parent", "instructor"], next });
  return asUser(user.id, async (tx) => {
    const thread = await repository.getThread(tx, conversationId, user.id);
    if (thread) await repository.markRead(tx, conversationId);
    return thread;
  });
}

export async function startConversation(input: StartConversationInput): Promise<string> {
  const user = await requireUser({ roles: ["parent"] });
  await rateLimited(CONVERSATION_RATE_LIMIT, user.id);
  await rateLimited(MESSAGE_RATE_LIMIT, user.id);
  return asUser(user.id, (tx) =>
    repository.startConversation(tx, input.instructorId, input.courseId ?? null, input.body),
  );
}

export async function sendMessage(
  input: SendMessageInput,
): Promise<SendResult & { role: "parent" | "instructor" }> {
  const user = await requireUser({ roles: ["parent", "instructor"] });
  await rateLimited(MESSAGE_RATE_LIMIT, user.id);
  const result = await asUser(user.id, (tx) => repository.sendMessage(tx, input.conversationId, input.body));
  return { ...result, role: user.role as "parent" | "instructor" };
}

/** Conversations with unread messages (header badge). `userId` comes from the session. */
export function countMyUnreadConversations(userId: string): Promise<number> {
  return asUser(userId, (tx) => repository.countUnreadConversations(tx, userId));
}

// --- Moderation (administrators) ---------------------------------------------------

async function asAdmin<T>(next: string, fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
  const user = await requireUser({ roles: ["admin"], next });
  return asUser(user.id, fn);
}

export function getHeldMessages(): Promise<HeldMessage[]> {
  return asAdmin("/admin/messages", (tx) => repository.listHeldMessages(tx));
}

export function getConversationForModeration(conversationId: string): Promise<AdminConversation | null> {
  return asAdmin("/admin/messages", (tx) => repository.getAdminConversation(tx, conversationId));
}

export async function moderateMessage(input: ModerateMessageInput): Promise<"approved" | "hidden"> {
  await asAdmin("/admin/messages", (tx) =>
    repository.moderateMessage(tx, input.messageId, input.action, input.reason ?? null),
  );
  return input.action === "approve" ? "approved" : "hidden";
}

export async function setConversationLock(input: ConversationLockInput): Promise<"locked" | "unlocked"> {
  await asAdmin("/admin/messages", (tx) =>
    repository.setConversationLock(tx, input.conversationId, input.action === "lock", input.reason ?? null),
  );
  return input.action === "lock" ? "locked" : "unlocked";
}
