import { Logo, LogoMark } from "@/components/shared";
import { brandConfig, type ColorScale } from "@/config/brand";
import { DsSection } from "./ds-section";

function Scale({ name, scale }: { name: string; scale: ColorScale }) {
  return (
    <div className="grid gap-2">
      <p className="text-sm font-semibold">{name}</p>
      <div className="grid grid-cols-11 overflow-hidden rounded-lg border border-line" dir="ltr">
        {Object.entries(scale).map(([step, hex]) => (
          <div key={step} className="grid gap-1">
            <div className="h-12" style={{ backgroundColor: hex }} />
            <div className="px-1 pb-1 text-center text-[0.65rem] leading-tight text-ink-muted">
              <div className="font-medium text-ink">{step}</div>
              <div className="hidden sm:block">{hex}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BrandSection() {
  const { colors } = brandConfig;
  const feedback = (["success", "warning", "danger", "info"] as const).map((tone) => ({
    tone,
    ...colors[tone],
  }));

  return (
    <DsSection
      id="brand"
      title="الهوية البصرية"
      description="جميع القيم مصدرها ملف إعدادات واحد: src/config/brand/brand.config.ts — تعديله يغيّر الموقع كله."
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex items-center justify-center rounded-xl border border-line bg-surface p-8">
          <Logo size="lg" />
        </div>
        <div className="flex items-center justify-center rounded-xl bg-primary-900 p-8">
          <Logo size="lg" tone="onDark" />
        </div>
        <div className="flex items-center justify-center gap-4 rounded-xl border border-line bg-surface p-8">
          <LogoMark className="size-16" title="الشعار" />
          <LogoMark className="size-10" />
          <LogoMark className="size-6" />
        </div>
      </div>
      <Scale name="Primary — الأخضر المائي (ثقة وهدوء)" scale={colors.primary} />
      <Scale name="Accent — المرجاني (طاقة ونشاط)" scale={colors.accent} />
      <Scale name="Neutral — الرمادي (نصوص وخلفيات)" scale={colors.neutral} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {feedback.map(({ tone, strong, soft }) => (
          <div
            key={tone}
            className="rounded-lg p-4 text-sm font-semibold"
            style={{ backgroundColor: soft, color: strong }}
          >
            {tone}
          </div>
        ))}
      </div>
    </DsSection>
  );
}
