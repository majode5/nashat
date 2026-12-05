import { CircleCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Container } from "@/components/layout";
import { LogoMark } from "@/components/shared";
import { brandConfig } from "@/config/brand";
import { CategoryIcon, type CategoryIconKey } from "@/features/categories";
import { getMessages } from "@/i18n";

/** Decorative activity tiles around the logo mark (not data — purely visual). */
const DECORATIVE_ICONS: readonly { icon: CategoryIconKey; tone: string }[] = [
  { icon: "waves", tone: "bg-sky-50 text-sky-700" },
  { icon: "goal", tone: "bg-primary-50 text-primary-700" },
  { icon: "palette", tone: "bg-accent-50 text-accent-700" },
  { icon: "music", tone: "bg-violet-50 text-violet-700" },
  { icon: "bot", tone: "bg-amber-50 text-amber-700" },
  { icon: "chess-king", tone: "bg-neutral-100 text-neutral-700" },
  { icon: "person-standing", tone: "bg-rose-50 text-rose-700" },
  { icon: "languages", tone: "bg-emerald-50 text-emerald-700" },
];

export interface HeroProps {
  /** Slot for the marketplace search form (added in Stage 2). */
  search?: ReactNode;
}

export function Hero({ search }: HeroProps) {
  const t = getMessages().home;

  return (
    <section className="relative overflow-hidden border-b border-line bg-gradient-to-b from-primary-50/70 to-background">
      <Container className="grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[1.15fr_1fr] lg:py-24">
        <div className="grid gap-6">
          <p className="w-fit rounded-full bg-surface px-3.5 py-1 text-sm font-medium text-primary-800 shadow-card">
            {t.eyebrow}
          </p>
          <h1 className="text-4xl leading-tight font-bold text-balance sm:text-5xl lg:text-[3.4rem]">
            {brandConfig.tagline}
          </h1>
          <p className="max-w-2xl text-lg text-pretty text-ink-muted">{t.heroDescription}</p>
          {search}
          <ul className="grid gap-2.5 sm:grid-cols-3 sm:gap-4">
            {t.trustPoints.map((point) => (
              <li key={point} className="flex items-center gap-2 text-sm font-medium text-ink">
                <CircleCheck className="size-5 shrink-0 text-primary-600" aria-hidden />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div aria-hidden className="relative mx-auto w-full max-w-md">
          <div className="grid grid-cols-3 gap-3 rounded-[2rem] border border-line bg-surface p-4 shadow-raised sm:gap-4 sm:p-6">
            {DECORATIVE_ICONS.slice(0, 4).map(({ icon, tone }) => (
              <div
                key={icon}
                className={`flex aspect-square items-center justify-center rounded-2xl ${tone}`}
              >
                <CategoryIcon icon={icon} className="size-8 sm:size-9" />
              </div>
            ))}
            <div className="flex aspect-square items-center justify-center rounded-2xl bg-primary-700">
              <LogoMark transparent className="size-16 sm:size-20" />
            </div>
            {DECORATIVE_ICONS.slice(4).map(({ icon, tone }) => (
              <div
                key={icon}
                className={`flex aspect-square items-center justify-center rounded-2xl ${tone}`}
              >
                <CategoryIcon icon={icon} className="size-8 sm:size-9" />
              </div>
            ))}
          </div>
          <div className="absolute -start-6 -bottom-6 -z-10 size-40 rounded-full bg-accent-200/50 blur-2xl" />
          <div className="absolute -end-8 -top-8 -z-10 size-48 rounded-full bg-primary-200/60 blur-2xl" />
        </div>
      </Container>
    </section>
  );
}
