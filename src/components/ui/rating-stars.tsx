import { Star } from "lucide-react";
import { getMessages } from "@/i18n";
import { cn } from "@/utils/cn";

export interface RatingStarsProps {
  /** Rating between 0 and 5 (decimals allowed). */
  value: number;
  className?: string;
  size?: "sm" | "md";
}

/** Read-only star rating; rounds to the nearest half star. */
export function RatingStars({ value, className, size = "sm" }: RatingStarsProps) {
  const clamped = Math.min(5, Math.max(0, value));
  const rounded = Math.round(clamped * 2) / 2;
  const iconSize = size === "sm" ? "size-4" : "size-5";

  return (
    <span
      className={cn("inline-flex items-center gap-0.5", className)}
      role="img"
      aria-label={getMessages().common.ratingOutOf5(clamped.toFixed(1))}
    >
      {[1, 2, 3, 4, 5].map((position) => {
        const fill = rounded >= position ? 1 : rounded >= position - 0.5 ? 0.5 : 0;
        return (
          <span key={position} className={cn("relative inline-block", iconSize)} aria-hidden>
            <Star
              className={cn("absolute inset-0 text-neutral-300", iconSize)}
              fill="currentColor"
              strokeWidth={0}
            />
            {fill > 0 && (
              // Clip from the start edge so half stars fill correctly in RTL.
              <span
                className="absolute inset-y-0 start-0 overflow-hidden"
                style={{ width: `${fill * 100}%` }}
              >
                <Star className={cn("text-amber-400", iconSize)} fill="currentColor" strokeWidth={0} />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
