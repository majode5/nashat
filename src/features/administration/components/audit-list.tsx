import { getMessages } from "@/i18n";
import { formatClockTime, formatDate } from "@/utils/format";
import type { AuditEntry } from "../types";

const a = getMessages().admin.audit;

const json = (value: unknown) => JSON.stringify(value, null, 2);

/** Audit entries, newest first; before/after data in a disclosure. */
export function AuditList({ entries }: { entries: readonly AuditEntry[] }) {
  return (
    <ul className="grid gap-3">
      {entries.map((entry) => {
        const hasMetadata = Object.keys(entry.metadata).length > 0;
        const hasData = entry.before !== null || entry.after !== null || hasMetadata;
        return (
          <li key={entry.id} className="grid gap-2 rounded-xl border border-line bg-surface p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-semibold">{a.actions[entry.action] ?? entry.action}</p>
              <time dateTime={entry.createdAt} className="text-sm text-ink-muted">
                {formatDate(new Date(entry.createdAt))} ·{" "}
                <bdi dir="ltr">{formatClockTime(entry.createdAt)}</bdi>
              </time>
            </div>
            <p className="text-sm text-ink-muted">
              {entry.actorName ?? a.system}
              {" · "}
              {a.entityTypes[entry.entityType] ?? entry.entityType}
              {entry.entityId && (
                <>
                  {" "}
                  <bdi dir="ltr" className="font-mono text-xs">
                    {/^[0-9a-f-]{36}$/i.test(entry.entityId)
                      ? `#${entry.entityId.slice(0, 8)}`
                      : entry.entityId}
                  </bdi>
                </>
              )}
            </p>
            {hasData && (
              <details className="text-sm">
                <summary className="cursor-pointer text-primary-700">{a.metadata}</summary>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {entry.before !== null && (
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-ink-muted">{a.before}</p>
                      <pre dir="ltr" className="overflow-x-auto rounded-lg bg-neutral-50 p-2 text-xs">
                        {json(entry.before)}
                      </pre>
                    </div>
                  )}
                  {entry.after !== null && (
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-ink-muted">{a.after}</p>
                      <pre dir="ltr" className="overflow-x-auto rounded-lg bg-neutral-50 p-2 text-xs">
                        {json(entry.after)}
                      </pre>
                    </div>
                  )}
                  {hasMetadata && (
                    <div className="min-w-0 sm:col-span-2">
                      <pre dir="ltr" className="overflow-x-auto rounded-lg bg-neutral-50 p-2 text-xs">
                        {json(entry.metadata)}
                      </pre>
                    </div>
                  )}
                </div>
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
}
