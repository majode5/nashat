import { cn } from "@/utils/cn";

export function Separator({ className, decorative = true }: { className?: string; decorative?: boolean }) {
  return (
    <hr
      role={decorative ? "presentation" : "separator"}
      className={cn("border-0 border-t border-line", className)}
    />
  );
}
