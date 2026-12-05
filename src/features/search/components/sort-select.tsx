"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Select, Spinner } from "@/components/ui";

export interface SortSelectProps {
  label: string;
  value: string;
  /** Option value → label and the results URL for that sort order (built on the server). */
  options: readonly { value: string; label: string; href: string }[];
}

/** Sort order picker; navigates to the URL of the chosen order. */
export function SortSelect({ label, value, options }: SortSelectProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <label className="flex items-center gap-2 text-sm text-ink-muted">
      <span className="whitespace-nowrap">{label}</span>
      <Select
        name="sort"
        value={value}
        options={options}
        className="h-10 min-w-40 text-sm"
        onChange={(event) => {
          const target = options.find((option) => option.value === event.target.value);
          if (target) startTransition(() => router.push(target.href, { scroll: false }));
        }}
      />
      {isPending && <Spinner className="size-4" />}
    </label>
  );
}
