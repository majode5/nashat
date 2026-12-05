import { ArrowLeft, Plus } from "lucide-react";
import { Button } from "@/components/ui";
import { DsSection } from "./ds-section";

export function ButtonsSection() {
  return (
    <DsSection id="buttons" title="الأزرار" description="عينات للعرض فقط في هذه الصفحة الداخلية.">
      <div className="flex flex-wrap items-center gap-3">
        <Button>زر أساسي</Button>
        <Button variant="accent">زر مميز</Button>
        <Button variant="secondary">زر ثانوي</Button>
        <Button variant="outline">زر محدد</Button>
        <Button variant="ghost">زر شفاف</Button>
        <Button variant="danger">حذف</Button>
        <Button variant="link">رابط نصي</Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm">صغير</Button>
        <Button size="md">متوسط</Button>
        <Button size="lg" endIcon={<ArrowLeft aria-hidden />}>
          كبير مع أيقونة
        </Button>
        <Button size="icon" variant="outline" aria-label="إضافة">
          <Plus aria-hidden />
        </Button>
        <Button isLoading>جارٍ الحفظ</Button>
        <Button disabled>غير متاح</Button>
      </div>
    </DsSection>
  );
}
