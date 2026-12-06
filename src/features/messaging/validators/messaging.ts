import { z } from "zod";
import { getMessages } from "@/i18n";
import { MESSAGE_MAX_LENGTH } from "../domain/messaging";

const t = getMessages().messaging.errors;

const body = z
  .string({ error: t.empty })
  .trim()
  .min(1, { error: t.empty })
  .max(MESSAGE_MAX_LENGTH, { error: t.tooLong });

export const sendMessageSchema = z.object({ conversationId: z.uuid(), body });
export type SendMessageInput = z.infer<typeof sendMessageSchema>;

export const startConversationSchema = z.object({
  instructorId: z.uuid(),
  courseId: z.preprocess((value) => (value === "" ? undefined : value), z.uuid().optional()),
  body,
});
export type StartConversationInput = z.infer<typeof startConversationSchema>;

export const moderateMessageSchema = z.object({
  messageId: z.uuid(),
  action: z.enum(["approve", "hide"]),
  reason: z.preprocess((value) => (value === "" ? undefined : value), z.string().trim().max(1000).optional()),
});
export type ModerateMessageInput = z.infer<typeof moderateMessageSchema>;

export const conversationLockSchema = z.object({
  conversationId: z.uuid(),
  action: z.enum(["lock", "unlock"]),
  reason: z.preprocess((value) => (value === "" ? undefined : value), z.string().trim().max(1000).optional()),
});
export type ConversationLockInput = z.infer<typeof conversationLockSchema>;
