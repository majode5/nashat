import type { ReactNode } from "react";

/** Heading row of a homepage section, with an optional trailing link. */
export function SectionHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
      <div className="grid gap-1.5">
        <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
        {description && <p className="text-ink-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}
