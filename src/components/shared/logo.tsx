import Link from "next/link";
import { brandConfig, logoGeometry } from "@/config/brand";
import { cn } from "@/utils/cn";

interface LogoMarkProps {
  className?: string;
  /** Render without the rounded tile (e.g. on a colored background). */
  transparent?: boolean;
  /** Override mark colors (defaults to brand logo colors). */
  colors?: { background: string; stroke: string; ball: string };
  title?: string;
}

/** The «ن» + ball mark. Geometry comes from src/config/brand/logo.ts. */
export function LogoMark({
  className,
  transparent = false,
  colors = brandConfig.logo,
  title,
}: LogoMarkProps) {
  const g = logoGeometry;
  return (
    <svg
      viewBox={g.viewBox}
      className={cn("size-10 shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {!transparent && <rect width={g.size} height={g.size} rx={g.cornerRadius} fill={colors.background} />}
      <path
        d={g.bowlPath}
        fill="none"
        stroke={colors.stroke}
        strokeWidth={g.strokeWidth}
        strokeLinecap="round"
      />
      <circle cx={g.ball.cx} cy={g.ball.cy} r={g.ball.r} fill={colors.ball} />
    </svg>
  );
}

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  /** "onDark" renders a white wordmark for dark backgrounds. */
  tone?: "default" | "onDark";
  /** Wrap in a link to the homepage. */
  href?: string;
}

const sizeClasses = {
  sm: { mark: "size-8", text: "text-xl" },
  md: { mark: "size-10", text: "text-2xl" },
  lg: { mark: "size-14", text: "text-4xl" },
} as const;

/** Full logo: mark + Arabic wordmark «نشاط». */
export function Logo({ className, size = "md", tone = "default", href }: LogoProps) {
  const classes = sizeClasses[size];
  const content = (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={classes.mark} />
      <span
        className={cn(
          "font-display leading-none font-bold tracking-tight",
          classes.text,
          tone === "onDark" ? "text-white" : "text-primary-900",
        )}
      >
        {brandConfig.name.primary}
      </span>
    </span>
  );

  if (!href) return content;
  return (
    <Link href={href} aria-label={brandConfig.name.primary} className="rounded-lg">
      {content}
    </Link>
  );
}
