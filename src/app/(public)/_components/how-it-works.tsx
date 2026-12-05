import { Container } from "@/components/layout";
import { getMessages } from "@/i18n";

/** Three-step explanation of the parent journey. */
export function HowItWorks() {
  const t = getMessages().home;

  return (
    <section className="border-t border-line bg-surface py-16 sm:py-20">
      <Container className="grid gap-10">
        <h2 className="text-center text-3xl font-bold">{t.howItWorksTitle}</h2>
        <ol className="grid gap-6 md:grid-cols-3">
          {t.steps.map((step, index) => (
            <li key={step.title} className="flex gap-4 rounded-xl bg-background p-6">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-700 font-display text-lg font-bold text-white">
                {index + 1}
              </span>
              <div className="grid gap-1">
                <h3 className="text-lg font-semibold">{step.title}</h3>
                <p className="text-ink-muted">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
