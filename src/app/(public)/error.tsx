"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { Container } from "@/components/layout";
import { Button, EmptyState } from "@/components/ui";
import { getMessages } from "@/i18n";

/**
 * Error boundary for public pages. Shows a generic message only — error
 * details are logged, never displayed (they may contain internals).
 */
export default function PublicError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = getMessages();

  useEffect(() => {
    console.error("[public-error]", error.digest ?? error.message);
  }, [error]);

  return (
    <Container width="narrow" className="py-16">
      <EmptyState
        icon={TriangleAlert}
        title={t.errors.genericTitle}
        description={t.errors.genericDescription}
        action={
          <Button onClick={reset} startIcon={<RotateCcw aria-hidden />}>
            {t.common.retry}
          </Button>
        }
      />
    </Container>
  );
}
