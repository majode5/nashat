import { Checkbox, FormField, Input, Select, Textarea } from "@/components/ui";
import { DsSection } from "./ds-section";

const cityOptions = [
  { value: "a", label: "مدينة أ" },
  { value: "b", label: "مدينة ب" },
];

export function FormsSection() {
  return (
    <DsSection
      id="forms"
      title="حقول الإدخال"
      description="كل حقل مربوط بعنوانه ورسائل المساعدة والخطأ لقارئات الشاشة."
    >
      <div className="grid gap-6 rounded-xl border border-line bg-surface p-6 md:grid-cols-2">
        <FormField label="اسم الدورة" hint="اسم واضح يصف النشاط والفئة العمرية" required>
          {(control) => <Input {...control} placeholder="مثال: سباحة للمبتدئين" />}
        </FormField>
        <FormField label="سعر الدورة (₪)" error="يجب أن يكون السعر أكبر من صفر" required>
          {(control) => <Input {...control} type="number" inputMode="numeric" defaultValue={0} />}
        </FormField>
        <FormField label="البلد">
          {(control) => <Select {...control} options={cityOptions} placeholder="اختر البلد" />}
        </FormField>
        <FormField label="رقم الهاتف" hint="سيظهر للأهالي فقط إذا سمحت بذلك">
          {(control) => <Input {...control} type="tel" dir="ltr" placeholder="050-0000000" />}
        </FormField>
        <FormField label="وصف الدورة" className="md:col-span-2" required>
          {(control) => <Textarea {...control} placeholder="ماذا سيتعلم الأطفال؟" />}
        </FormField>
        <Checkbox
          label="أوافق على شروط الاستخدام"
          description="يمكن إلغاء الموافقة في أي وقت من الإعدادات."
        />
        <FormField label="حقل معطل">
          {(control) => <Input {...control} disabled defaultValue="قيمة ثابتة" />}
        </FormField>
      </div>
    </DsSection>
  );
}
