import { SearchX } from "lucide-react";
import { Alert, Badge, EmptyState, Skeleton, Spinner } from "@/components/ui";
import { COURSE_STATUSES, CourseStatusBadge } from "@/features/courses";
import { DsSection } from "./ds-section";

export function FeedbackSection() {
  return (
    <DsSection id="feedback" title="الحالات والتنبيهات">
      <div className="flex flex-wrap gap-2">
        {COURSE_STATUSES.map((status) => (
          <CourseStatusBadge key={status} status={status} />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Badge tone="primary" size="md">
          سباحة
        </Badge>
        <Badge tone="accent" size="md">
          جديد
        </Badge>
        <Badge tone="success">مؤكد</Badge>
        <Badge tone="warning">بانتظار الدفع</Badge>
        <Badge tone="danger">ملغى</Badge>
        <Badge tone="info">عربون مدفوع</Badge>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Alert tone="info" title="فترة تجربة مجانية">
          تبقّى 142 يومًا على انتهاء فترة التجربة.
        </Alert>
        <Alert tone="success" title="تم الحفظ">
          تم تحديث بيانات الدورة بنجاح.
        </Alert>
        <Alert tone="warning" title="الدورة غير مكتملة">
          أضف جدولًا أسبوعيًا قبل إرسال الدورة للنشر.
        </Alert>
        <Alert tone="danger" title="تعذّر الحجز">
          لم تعد هناك أماكن شاغرة في هذه الدورة.
        </Alert>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface">
          <EmptyState
            icon={SearchX}
            title="لا توجد نتائج"
            description="جرّبوا تغيير الفلاتر أو البحث في بلد آخر."
          />
        </div>
        <div className="grid content-start gap-3 rounded-xl border border-line bg-surface p-6">
          <div className="flex items-center gap-2 text-sm text-ink-muted">
            <Spinner label="جارٍ التحميل" /> جارٍ التحميل…
          </div>
          <Skeleton className="h-40 w-full rounded-lg" />
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
        </div>
      </div>
    </DsSection>
  );
}
