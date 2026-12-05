import type { ComponentProps } from "react";
import { cn } from "@/utils/cn";

const widths = { narrow: "max-w-3xl", default: "max-w-7xl", wide: "max-w-[90rem]" } as const;

export interface ContainerProps extends ComponentProps<"div"> {
  width?: keyof typeof widths;
}

/** Horizontally centered page container with responsive gutters. */
export function Container({ className, width = "default", ...props }: ContainerProps) {
  return <div className={cn("mx-auto w-full px-4 sm:px-6 lg:px-8", widths[width], className)} {...props} />;
}
