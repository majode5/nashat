import type { ComponentProps } from "react";
import { cn } from "@/utils/cn";

/** Shared field chrome for inputs, selects and textareas. */
export const fieldBaseClasses = cn(
  "w-full rounded-lg border border-line-strong bg-surface px-3.5 text-ink placeholder:text-ink-subtle",
  "transition-[border-color,box-shadow] duration-150",
  "hover:border-neutral-400",
  "focus:border-primary-600 focus:ring-3 focus:ring-primary-100 focus:outline-none",
  "disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-ink-subtle",
  "aria-invalid:border-danger aria-invalid:focus:ring-danger-soft",
);

export interface InputProps extends ComponentProps<"input"> {
  /** Marks the field invalid (styles + aria-invalid). Usually set by <FormField>. */
  invalid?: boolean;
}

export function Input({ className, invalid, type = "text", ...props }: InputProps) {
  return (
    <input
      type={type}
      aria-invalid={invalid || undefined}
      className={cn(fieldBaseClasses, "h-11", className)}
      {...props}
    />
  );
}
