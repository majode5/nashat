import { brandConfig } from "@/config/brand";
import { DsSection } from "./ds-section";

export function TypographySection() {
  const { display, body } = brandConfig.typography;
  return (
    <DsSection
      id="typography"
      title="الخطوط"
      description={`العناوين: ${display.family} — النصوص: ${body.family}`}
    >
      <div className="grid gap-4 rounded-xl border border-line bg-surface p-6">
        <p className="font-display text-5xl font-bold">عنوان رئيسي كبير</p>
        <p className="font-display text-3xl font-semibold">عنوان قسم متوسط</p>
        <p className="font-display text-xl font-semibold">عنوان بطاقة</p>
        <p className="max-w-2xl text-base">
          نص أساسي للقراءة المريحة: دورة سباحة للمبتدئين بإشراف مدربة معتمدة، لقاءان أسبوعيًا يومي الأحد
          والثلاثاء من الساعة 17:00 حتى 18:00، للأعمار 6–10 سنوات.
        </p>
        <p className="text-sm text-ink-muted">نص ثانوي صغير للملاحظات والتفاصيل الإضافية.</p>
        <p className="tabular-nums-isolate text-2xl font-bold">1,250 ₪ · 17:30 · 2027</p>
      </div>
    </DsSection>
  );
}
