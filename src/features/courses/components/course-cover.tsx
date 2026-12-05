import Image from "next/image";
import { CategoryIcon } from "@/features/categories";
import { isUnoptimizedImage } from "@/lib/media";
import { cn } from "@/utils/cn";

export interface CourseCoverProps {
  url: string | null;
  alt: string;
  categoryIcon: string;
  /** Responsive `sizes` hint for next/image. */
  sizes: string;
  priority?: boolean;
  className?: string;
}

/** Course cover image (3:2), with a category-icon fallback when none exists. */
export function CourseCover({ url, alt, categoryIcon, sizes, priority, className }: CourseCoverProps) {
  return (
    <div className={cn("relative aspect-[3/2] overflow-hidden bg-primary-50", className)}>
      {url ? (
        <Image
          src={url}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized={isUnoptimizedImage(url)}
          className="object-cover"
        />
      ) : (
        <div
          className="flex size-full items-center justify-center text-primary-600"
          role="img"
          aria-label={alt}
        >
          <CategoryIcon icon={categoryIcon} className="size-14" />
        </div>
      )}
    </div>
  );
}
