import type { ReactNode } from "react";
import { Card, CardBody } from "@/components/ui";

/** Centered card used by the sign-in, sign-up and password pages. */
export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="mx-auto grid w-full max-w-md gap-5 py-10 sm:py-14">
      <Card>
        <CardBody className="grid gap-6">
          <header className="grid gap-1.5 text-center">
            <h1 className="text-2xl font-bold">{title}</h1>
            {subtitle && <p className="text-ink-muted">{subtitle}</p>}
          </header>
          {children}
        </CardBody>
      </Card>
      {footer && <div className="text-center text-sm text-ink-muted">{footer}</div>}
    </div>
  );
}
