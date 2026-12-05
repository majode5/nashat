import { Compass } from "lucide-react";
import { Container } from "@/components/layout";
import { Logo } from "@/components/shared";
import { EmptyState, LinkButton } from "@/components/ui";
import { getMessages } from "@/i18n";

export default function NotFound() {
  const t = getMessages();
  return (
    <Container width="narrow" className="flex flex-1 flex-col items-center justify-center gap-6 py-16">
      <Logo href="/" />
      <EmptyState
        icon={Compass}
        title={t.errors.notFoundTitle}
        description={t.errors.notFoundDescription}
        action={<LinkButton href="/">{t.common.backToHome}</LinkButton>}
      />
    </Container>
  );
}
