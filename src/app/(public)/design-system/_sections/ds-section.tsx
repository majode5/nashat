import type { ReactNode } from "react";

/** Layout wrapper for one design-system section. */
export function DsSection({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="grid scroll-mt-24 gap-6 border-t border-line pt-10"
    >
      <div className="grid gap-1">
        <h2 id={`${id}-title`} className="text-2xl font-bold">
          {title}
        </h2>
        {description && <p className="max-w-3xl text-ink-muted">{description}</p>}
      </div>
      {children}
    </section>
  );
}
