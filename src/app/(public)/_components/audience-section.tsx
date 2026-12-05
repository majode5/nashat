import { Presentation, Users } from "lucide-react";
import { Container } from "@/components/layout";
import { Card, CardBody, LinkButton } from "@/components/ui";
import { getMessages } from "@/i18n";

/** Value proposition for the two primary audiences. */
export function AudienceSection() {
  const t = getMessages().home;
  const audiences = [
    {
      icon: Users,
      title: t.parentsTitle,
      description: t.parentsDescription,
      tone: "bg-primary-50 text-primary-700",
      cta: { label: t.parentsCta, href: "/register" },
    },
    {
      icon: Presentation,
      title: t.instructorsTitle,
      description: t.instructorsDescription,
      tone: "bg-accent-50 text-accent-700",
      cta: { label: t.instructorsCta, href: "/register?role=instructor" },
    },
  ];

  return (
    <section className="py-16 sm:py-20">
      <Container className="grid gap-5 md:grid-cols-2">
        {audiences.map(({ icon: Icon, title, description, tone, cta }) => (
          <Card key={title} className="h-full">
            <CardBody className="flex h-full flex-col gap-4 sm:p-8">
              <span className={`flex size-12 items-center justify-center rounded-xl ${tone}`}>
                <Icon className="size-6" aria-hidden />
              </span>
              <h2 className="text-2xl font-bold">{title}</h2>
              <p className="text-ink-muted">{description}</p>
              <div className="mt-auto pt-2">
                <LinkButton href={cta.href} variant="outline">
                  {cta.label}
                </LinkButton>
              </div>
            </CardBody>
          </Card>
        ))}
      </Container>
    </section>
  );
}
