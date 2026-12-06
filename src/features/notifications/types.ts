export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  linkPath: string | null;
  data: Readonly<Record<string, unknown>>;
  readAt: string | null;
  createdAt: string;
}

/** Counts shown in the header for signed-in parents and instructors. */
export interface InboxCounts {
  notifications: number;
  conversations: number;
}
