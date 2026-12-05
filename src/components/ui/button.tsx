import { cva, type VariantProps } from "class-variance-authority";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/utils/cn";
import { Spinner } from "./spinner";

/**
 * Button styles. Exported so other elements (e.g. links) can look like buttons
 * without duplicating classes.
 */
export const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap",
    "transition-colors duration-150 select-none",
    "disabled:pointer-events-none disabled:opacity-55 aria-disabled:pointer-events-none aria-disabled:opacity-55",
    "[&_svg]:size-[1.15em] [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary: "bg-primary-700 text-white shadow-sm hover:bg-primary-800 active:bg-primary-900",
        accent: "bg-accent-700 text-white shadow-sm hover:bg-accent-800 active:bg-accent-900",
        secondary: "bg-primary-50 text-primary-800 hover:bg-primary-100 active:bg-primary-200",
        outline: "border border-line-strong bg-surface text-ink hover:border-neutral-400 hover:bg-neutral-50",
        ghost: "text-ink hover:bg-neutral-100 active:bg-neutral-200",
        danger: "bg-danger text-white shadow-sm hover:brightness-95 active:brightness-90",
        link: "h-auto px-0 text-primary-700 underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-9 px-3 text-sm",
        md: "h-11 px-5 text-[0.95rem]",
        lg: "h-13 px-7 text-base",
        icon: "size-11",
      },
      fullWidth: {
        true: "w-full",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;

export interface ButtonProps extends ComponentProps<"button">, ButtonVariantProps {
  /** Shows a spinner, disables the button and sets aria-busy. */
  isLoading?: boolean;
  /** Icon rendered before the label (on the right in RTL). */
  startIcon?: ReactNode;
  /** Icon rendered after the label (on the left in RTL). */
  endIcon?: ReactNode;
}

export function Button({
  className,
  variant,
  size,
  fullWidth,
  isLoading = false,
  startIcon,
  endIcon,
  disabled,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size, fullWidth }), className)}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      {...props}
    >
      {isLoading ? <Spinner /> : startIcon}
      {children}
      {!isLoading && endIcon}
    </button>
  );
}

export interface LinkButtonProps extends ComponentProps<typeof Link>, ButtonVariantProps {
  startIcon?: ReactNode;
  endIcon?: ReactNode;
}

/** A Next.js link styled as a button (navigation, not actions). */
export function LinkButton({
  className,
  variant,
  size,
  fullWidth,
  startIcon,
  endIcon,
  children,
  ...props
}: LinkButtonProps) {
  return (
    <Link className={cn(buttonVariants({ variant, size, fullWidth }), className)} {...props}>
      {startIcon}
      {children}
      {endIcon}
    </Link>
  );
}
