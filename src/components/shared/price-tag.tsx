import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";
import { formatPrice } from "@/utils/format";
import type { Agorot } from "@/utils/money";

export interface PriceTagProps {
  /** Total course price in agorot. */
  amount: Agorot;
  /** Show the "for the whole course" qualifier. */
  showQualifier?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses = { sm: "text-base", md: "text-xl", lg: "text-3xl" } as const;

/** Displays a total price in ₪. Prices are always explicit amounts. */
export function PriceTag({ amount, showQualifier = false, size = "md", className }: PriceTagProps) {
  return (
    <span className={cn("inline-flex items-baseline gap-1.5", className)}>
      <span className={cn("tabular-nums-isolate font-display font-bold text-ink", sizeClasses[size])}>
        {formatPrice(amount)}
      </span>
      {showQualifier && <span className="text-sm text-ink-muted">{getMessages().common.perCourse}</span>}
    </span>
  );
}
