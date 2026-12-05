import { CalendarDays, Clock, MapPin, UsersRound } from "lucide-react";
import { PriceTag } from "@/components/shared";
import { Avatar, Badge, Card, CardBody, CardFooter, RatingStars } from "@/components/ui";
import { CATEGORY_ICON_KEYS, CategoryIcon } from "@/features/categories";
import { getMessages } from "@/i18n";
import { formatAgeRange, formatDateRange, formatDayOfWeek, formatTime } from "@/utils/format";
import { DsSection } from "./ds-section";

export function DataDisplaySection() {
  const t = getMessages().common;
  return (
    <DsSection
      id="data-display"
      title="عرض البيانات"
      description="عناصر بناء بطاقات الدورات وملفات المدربين (بيانات توضيحية ثابتة)."
    >
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <Card className="overflow-hidden">
          <div className="flex h-40 items-center justify-center bg-sky-50 text-sky-700">
            <CategoryIcon icon="waves" className="size-14" />
          </div>
          <CardBody className="grid gap-3">
            <div className="flex items-center justify-between gap-2">
              <Badge tone="primary">سباحة</Badge>
              <span className="flex items-center gap-1 text-sm text-ink-muted">
                <RatingStars value={4.5} /> ({t.reviewsCount(18)})
              </span>
            </div>
            <h3 className="text-lg font-semibold">سباحة للمبتدئين</h3>
            <ul className="grid gap-1.5 text-sm text-ink-muted">
              <li className="flex items-center gap-2">
                <MapPin className="size-4" aria-hidden /> المسبح البلدي
              </li>
              <li className="flex items-center gap-2">
                <CalendarDays className="size-4" aria-hidden /> {formatDateRange("2027-01-10", "2027-03-28")}
              </li>
              <li className="flex items-center gap-2">
                <Clock className="size-4" aria-hidden /> {formatDayOfWeek(0)} و{formatDayOfWeek(2)} ·{" "}
                <span className="tabular-nums-isolate">
                  {formatTime("17:00:00")}–{formatTime("18:00:00")}
                </span>
              </li>
              <li className="flex items-center gap-2">
                <UsersRound className="size-4" aria-hidden /> {t.ages}: {formatAgeRange(6, 10)} ·{" "}
                {t.seatsLeft(3)}
              </li>
            </ul>
          </CardBody>
          <CardFooter className="justify-between">
            <PriceTag amount={65000} showQualifier />
          </CardFooter>
        </Card>

        <div className="grid content-start gap-6">
          <div className="flex flex-wrap items-center gap-4">
            <Avatar name="سارة خليل" size="xl" />
            <Avatar name="مركز النجوم" size="lg" />
            <Avatar name="أحمد" size="md" />
            <Avatar name="ليلى" size="sm" />
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <RatingStars value={5} size="md" />
            <RatingStars value={3.5} size="md" />
            <PriceTag amount={50000} size="lg" />
            <PriceTag amount={12550} size="sm" />
          </div>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-10">
            {CATEGORY_ICON_KEYS.map((key) => (
              <div
                key={key}
                title={key}
                className="flex aspect-square items-center justify-center rounded-lg border border-line bg-surface text-primary-700"
              >
                <CategoryIcon icon={key} className="size-6" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </DsSection>
  );
}
