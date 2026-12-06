import Image from "next/image";
import { cn } from "@/utils/cn";

const sizes = { sm: 32, md: 44, lg: 64, xl: 96 } as const;

export interface AvatarProps {
  name: string;
  src?: string | null;
  size?: keyof typeof sizes;
  className?: string;
  /**
   * Purely visual (the surrounding control already names the person): the
   * initials are drawn with CSS so they add no text to the accessible name
   * check (WCAG 2.5.3 "label in name").
   */
  decorative?: boolean;
}

/** Arabic definite article; skipped so "مركز النجوم" → "من" rather than "ما". */
const ARABIC_DEFINITE_ARTICLE = /^ال(?=.{2,})/;

/** First letters of the first two words, e.g. "سارة خليل" → "سخ". */
export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.replace(ARABIC_DEFINITE_ARTICLE, "").charAt(0))
    .join("");
}

/** User/instructor picture with an initials fallback. */
export function Avatar({ name, src, size = "md", className, decorative = false }: AvatarProps) {
  const pixels = sizes[size];
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-100 font-display font-semibold text-primary-800",
        className,
      )}
      style={{ width: pixels, height: pixels, fontSize: pixels * 0.36 }}
      aria-hidden={decorative || undefined}
    >
      {src ? (
        <Image src={src} alt={decorative ? "" : name} fill sizes={`${pixels}px`} className="object-cover" />
      ) : decorative ? (
        <span data-initials={getInitials(name)} className="before:content-[attr(data-initials)]" />
      ) : (
        <span aria-label={name} role="img">
          {getInitials(name)}
        </span>
      )}
    </span>
  );
}
