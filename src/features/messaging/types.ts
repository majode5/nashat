export type MessagingRole = "parent" | "instructor";
export type ModerationStatus = "visible" | "flagged" | "hidden";

export interface ConversationSummary {
  id: string;
  otherName: string;
  courseId: string | null;
  courseTitle: string | null;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  lastMessageFromMe: boolean;
  unread: boolean;
  isLocked: boolean;
}

export interface ThreadMessage {
  id: string;
  mine: boolean;
  senderName: string;
  body: string;
  status: ModerationStatus;
  flags: string[];
  createdAt: string;
}

export interface ConversationThread {
  id: string;
  role: MessagingRole;
  parentId: string;
  instructorId: string;
  otherName: string;
  /** Public profile slug of the instructor (for the parent's link). */
  instructorSlug: string | null;
  courseId: string | null;
  courseTitle: string | null;
  isLocked: boolean;
  messages: ThreadMessage[];
}

export interface HeldMessage {
  id: string;
  conversationId: string;
  body: string;
  flags: string[];
  createdAt: string;
  senderName: string;
  recipientName: string;
  courseTitle: string | null;
  isLocked: boolean;
}

export interface AdminConversation {
  id: string;
  parentName: string;
  instructorName: string;
  courseTitle: string | null;
  isLocked: boolean;
  messages: (ThreadMessage & { senderRole: MessagingRole; moderatedAt: string | null })[];
}

export interface SendResult {
  messageId: string;
  status: ModerationStatus;
  flags: string[];
}
