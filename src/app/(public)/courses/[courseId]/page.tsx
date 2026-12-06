import { CalendarDays, ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Container } from "@/components/layout";
import { PriceTag } from "@/components/shared";
import { Badge, Card, CardBody } from "@/components/ui";
import { CategoryIcon } from "@/features/categories";
import {
  CourseCover,
  CourseFacts,
  CourseGrid,
  SeatsIndicator,
  ViewTracker,
  WeeklySchedule,
  pricePerSession,
} from "@/features/courses";
import { getCurrentUser } from "@/features/authentication/server";
import { BookingCta } from "@/features/bookings";
import { AskInstructorCta } from "@/features/messaging";
import { getCourseBookingAvailability } from "@/features/bookings/server";
import { getPublicCourse, getRelatedCourses } from "@/features/courses/server";
import { ContactLinks, InstructorSummary } from "@/features/instructors";
import { getInstructorContactOptions } from "@/features/instructors/server";
import { RatingSummaryCard, ReviewList } from "@/features/reviews";
import { getReviewsOverview } from "@/features/reviews/server";
import { searchHref } from "@/features/search";
import { getMessages } from "@/i18n";
import { formatDate, formatPrice, todayIsoDate } from "@/utils/format";

export const dynamic = "force-dynamic";

type Params = Promise<{ courseId: string }>;

async function loadCourse(params: Params) {
  const { courseId } = await params;
  if (!z.uuid().safeParse(courseId).success) notFound();
  const course = await getPublicCourse(courseId);
  if (!course) notFound();
  return course;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const course = await loadCourse(params);
  const description = course.summary ?? course.description.slice(0, 160);
  return {
    title: course.title,
    description,
    openGraph: { title: course.title, description, images: course.coverUrl ? [course.coverUrl] : undefined },
  };
}

export default async function CourseDetailsPage({ params }: { params: Params }) {
  const t = getMessages();
  const course = await loadCourse(params);
  const [contactOptions, reviews, related, availability, viewer] = await Promise.all([
    getInstructorContactOptions(course.instructor.id),
    getReviewsOverview({ courseId: course.id }),
    getRelatedCourses(course),
    getCourseBookingAvailability(course.id),
    getCurrentUser(),
  ]);
  const perSession = pricePerSession(course.priceAgorot, course.sessionsCount);
  const hasStarted = course.startDate <= todayIsoDate();

  return (
    <>
      <ViewTracker courseId={course.id} />
      <Container className="py-6 sm:py-8">
        <nav aria-label="breadcrumb" className="mb-5 text-sm text-ink-muted">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/courses" className="hover:text-ink hover:underline">
                {t.course.breadcrumbCourses}
              </Link>
            </li>
            <li aria-hidden>
              <ChevronLeft className="size-4" />
            </li>
            <li>
              <Link
                href={searchHref({ category: course.category.slug })}
                className="hover:text-ink hover:underline"
              >
                {course.category.name}
              </Link>
            </li>
            <li aria-hidden>
              <ChevronLeft className="size-4" />
            </li>
            <li aria-current="page" className="truncate font-medium text-ink">
              {course.title}
            </li>
          </ol>
        </nav>

        {/* Mobile order: header → price/contact → details. Desktop: price/contact is a sticky sidebar. */}
        <div className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:grid-rows-[auto_1fr]">
          <header className="grid min-w-0 gap-5 lg:col-start-1">
            <CourseCover
              url={course.coverUrl}
              alt={t.course.coverAlt(course.title)}
              categoryIcon={course.category.icon}
              sizes="(min-width: 1024px) 60vw, 100vw"
              priority
              className="rounded-2xl"
            />
            <div className="grid gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="primary" size="md">
                  <CategoryIcon icon={course.category.icon} className="size-4" />
                  {course.category.name}
                </Badge>
                <Badge tone="neutral" size="md">
                  {course.location.name}
                </Badge>
                {course.isDemo && (
                  <Badge tone="warning" size="md">
                    {t.common.demoBadge}
                  </Badge>
                )}
              </div>
              <h1 className="text-3xl leading-tight font-bold text-balance sm:text-4xl">{course.title}</h1>
              {course.summary && <p className="text-lg text-pretty text-ink-muted">{course.summary}</p>}
            </div>
          </header>

          <aside className="lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
            <Card className="shadow-raised">
              <CardBody className="grid gap-5">
                <div className="grid gap-1">
                  <span className="text-sm text-ink-muted">{t.course.totalPrice}</span>
                  <PriceTag amount={course.priceAgorot} size="lg" />
                  <span className="text-sm text-ink-muted">
                    {t.common.sessionsCount(course.sessionsCount)}
                    {perSession !== null && <> · {t.course.pricePerSession(formatPrice(perSession))}</>}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-neutral-50 px-3 py-2.5 text-sm">
                  <span className="flex items-center gap-2 font-medium">
                    <CalendarDays className="size-4 text-primary-700" aria-hidden />
                    {hasStarted ? t.course.started : t.course.startsOn(formatDate(course.startDate))}
                  </span>
                  <SeatsIndicator
                    seatsLeft={course.seatsLeft}
                    capacity={course.capacity}
                    status={course.status}
                  />
                </div>
                <BookingCta
                  courseId={course.id}
                  availability={availability}
                  viewerRole={viewer?.role ?? null}
                />
                <div className="grid gap-3 border-t border-line pt-5">
                  <div className="grid gap-1">
                    <h2 className="font-bold">{t.course.contactTitle}</h2>
                    <p className="text-sm text-ink-muted">
                      {contactOptions.length > 0 ? t.course.contactDescription : t.course.contactUnavailable}
                    </p>
                  </div>
                  {contactOptions.length > 0 ? (
                    <ContactLinks options={contactOptions} />
                  ) : (
                    <Link
                      href={`/instructors/${course.instructor.slug}`}
                      className="font-medium text-primary-700 underline-offset-4 hover:underline"
                    >
                      {t.course.viewProfile}
                    </Link>
                  )}
                  <AskInstructorCta
                    viewerRole={viewer?.role ?? null}
                    returnTo={`/courses/${course.id}`}
                    instructorId={course.instructor.id}
                    instructorName={course.instructor.name}
                    courseId={course.id}
                    courseTitle={course.title}
                  />
                </div>
              </CardBody>
            </Card>
          </aside>

          <article className="grid min-w-0 content-start gap-8 lg:col-start-1">
            <Card>
              <CardBody>
                <CourseFacts course={course} />
              </CardBody>
            </Card>

            <section className="grid gap-4">
              <h2 className="text-xl font-bold">{t.course.schedule}</h2>
              <WeeklySchedule slots={course.weeklySchedule} />
            </section>

            <section className="grid gap-3">
              <h2 className="text-xl font-bold">{t.course.aboutCourse}</h2>
              <p className="leading-relaxed text-pretty whitespace-pre-line">{course.description}</p>
            </section>

            <section className="grid gap-3">
              <h2 className="text-xl font-bold">
                {course.instructor.kind === "center" ? t.course.center : t.course.instructor}
              </h2>
              <InstructorSummary {...course.instructor} className="w-fit" />
            </section>

            <section className="grid gap-4">
              <h2 className="text-xl font-bold">{t.course.reviewsTitle}</h2>
              <RatingSummaryCard summary={reviews.summary} />
              <ReviewList reviews={reviews.reviews} />
            </section>
          </article>
        </div>

        {related.length > 0 && (
          <section className="mt-14 grid gap-6 border-t border-line pt-10">
            <h2 className="text-2xl font-bold">{t.course.relatedTitle}</h2>
            <CourseGrid courses={related} />
          </section>
        )}
      </Container>
    </>
  );
}
