import type { ComponentProps } from "react";
import { cn } from "@/utils/cn";

/** Placeholder block shown while content loads. */
export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div aria-hidden className={cn("animate-pulse rounded-md bg-neutral-200/70", className)} {...props} />
  );
}
