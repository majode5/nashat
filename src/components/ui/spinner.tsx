import { LoaderCircle } from "lucide-react";
import { cn } from "@/utils/cn";

interface SpinnerProps {
  className?: string;
  /** Accessible label; omit when the spinner is decorative (e.g. inside a labelled button). */
  label?: string;
}

/** Indeterminate loading indicator. */
export function Spinner({ className, label }: SpinnerProps) {
  return (
    <LoaderCircle
      className={cn("size-5 animate-spin", className)}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "status" : undefined}
    />
  );
}
