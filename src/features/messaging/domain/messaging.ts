/** Messaging rules shared by the UI and services (the database enforces them again). */

export const MESSAGE_MAX_LENGTH = 2000;

/** Thread paths per role: parents read under /account, instructors under /dashboard. */
export function messagesBasePath(role: "parent" | "instructor"): string {
  return role === "parent" ? "/account/messages" : "/dashboard/messages";
}

/** Single-line preview of a message body. */
export function messagePreview(body: string, max = 90): string {
  const line = body.replace(/\s+/g, " ").trim();
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

/**
 * What the reader sees of a message: their own held or hidden messages show a
 * notice; other people's never reach them (RLS), so they are always visible.
 */
export function messageNotice(message: {
  mine: boolean;
  status: "visible" | "flagged" | "hidden";
}): "held" | "hidden" | null {
  if (!message.mine || message.status === "visible") return null;
  return message.status === "flagged" ? "held" : "hidden";
}
