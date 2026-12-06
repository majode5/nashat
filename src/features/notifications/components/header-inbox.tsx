import Link from "next/link";
import { Bell, MessageCircle } from "lucide-react";
import { getMessages } from "@/i18n";
import type { InboxCounts } from "../types";

const t = getMessages().notifications;

/** Visible badge text: "", "1"…"99", "99+". */
const badge = (count: number) => (count <= 0 ? "" : count > 99 ? "99+" : String(count));

function CountDot({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden
      className="absolute -end-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-danger px-1 text-[11px] leading-5 font-bold text-white"
    >
      {badge(count)}
    </span>
  );
}

/** Header shortcuts for signed-in parents and instructors: messages and notifications, with unread counts. */
export function HeaderInbox({ counts, messagesHref }: { counts: InboxCounts; messagesHref: string }) {
  const linkClass =
    "relative flex size-10 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-neutral-100 hover:text-ink";
  return (
    <>
      <Link
        href={messagesHref}
        className={linkClass}
        aria-label={t.messagesLink(badge(counts.conversations))}
      >
        <MessageCircle className="size-5" aria-hidden />
        <CountDot count={counts.conversations} />
      </Link>
      <Link href="/notifications" className={linkClass} aria-label={t.bell(badge(counts.notifications))}>
        <Bell className="size-5" aria-hidden />
        <CountDot count={counts.notifications} />
      </Link>
    </>
  );
}
