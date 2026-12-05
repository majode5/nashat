import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/layout";
import { isDesignSystemPageEnabled } from "@/config/env.server";
import { BrandSection } from "./_sections/brand-section";
import { ButtonsSection } from "./_sections/buttons-section";
import { DataDisplaySection } from "./_sections/data-display-section";
import { FeedbackSection } from "./_sections/feedback-section";
import { FormsSection } from "./_sections/forms-section";
import { TypographySection } from "./_sections/typography-section";

export const metadata: Metadata = {
  title: "نظام التصميم",
  robots: { index: false, follow: false },
};

/**
 * Internal living style guide for developers and designers.
 * Disabled in production unless ENABLE_DESIGN_SYSTEM_PAGE=true.
 */
export default function DesignSystemPage() {
  if (!isDesignSystemPageEnabled()) notFound();

  return (
    <Container className="grid gap-12 py-12">
      <header className="grid gap-2">
        <h1 className="text-4xl font-bold">نظام التصميم</h1>
        <p className="max-w-3xl text-lg text-ink-muted">
          مرجع داخلي للمكوّنات القابلة لإعادة الاستخدام والهوية البصرية. استخدموا هذه المكوّنات بدل كتابة أنماط
          جديدة.
        </p>
      </header>
      <BrandSection />
      <TypographySection />
      <ButtonsSection />
      <FormsSection />
      <FeedbackSection />
      <DataDisplaySection />
    </Container>
  );
}
