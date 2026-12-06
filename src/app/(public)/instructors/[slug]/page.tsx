import { Award, BookOpen, CalendarCheck, MapPin, Star } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/layout";
import { Avatar, Badge, Card, CardBody, EmptyState } from "@/components/ui";
import { CourseGrid } from "@/features/courses";
import { getInstructorPublicCourses } from "@/features/courses/server";
import { getCurrentUser } from "@/features/authentication/server";
import { ContactLinks } from "@/features/instructors";
import { AskInstructorCta } from "@/features/messaging";
import { getPublicInstructor } from "@/features/instructors/server";
import { RatingSummaryCard, ReviewList } from "@/features/reviews";
import { getReviewsOverview } from "@/features/reviews/server";
import { getMessages } from "@/i18n";
import { formatDate } from "@/utils/format";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

async function loadInstructor(params: Params) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 80) notFound();
  const instructor = await getPublicInstructor(slug);
  if (!instructor) notFound();
  return instructor;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const instructor = await loadInstructor(params);
  return {
    title: instructor.displayName,
    description: instructor.headline ?? instructor.bio?.slice(0, 160) ?? undefined,
  };
}

export default async function InstructorPage({ params }: { params: Params }) {
  const t = getMessages();
  const instructor = await loadInstructor(params);
  const [courses, reviews, viewer] = await Promise.all([
    getInstructorPublicCourses(instructor.id),
    getReviewsOverview({ instructorId: instructor.id }),
    getCurrentUser(),
  ]);
  const ask = (
    <AskInstructorCta
      viewerRole={viewer?.role ?? null}
      returnTo={`/instructors/${instructor.slug}`}
      instructorId={instructor.id}
      instructorName={instructor.displayName}
    />
  );

  const stats = [
    instructor.yearsExperience !== null && {
      icon: Award,
      label: t.instructor.experience,
      value: t.common.yearsCount(instructor.yearsExperience),
    },
    {
      icon: Star,
      label: t.instructor.rating,
      value:
        instructor.ratingAverage !== null
          ? `${instructor.ratingAverage.toFixed(1)} · ${t.common.reviewsCount(instructor.ratingCount)}`
          : t.instructor.newInstructor,
    },
    { icon: BookOpen, label: t.instructor.coursesTitle, value: t.common.coursesCount(courses.length) },
  ].filter((stat) => stat !== false);

  return (
    <>
      <section className="border-b border-line bg-gradient-to-b from-primary-50/80 to-background">
        <Container className="grid gap-6 py-8 sm:py-12 lg:grid-cols-[1fr_20rem] lg:items-start">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <Avatar
              name={instructor.displayName}
              src={instructor.avatarUrl}
              size="xl"
              className="ring-4 ring-surface"
            />
            <div className="grid gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="primary" size="md">
                  {instructor.kind === "center" ? t.instructor.center : t.instructor.individual}
                </Badge>
                {instructor.isDemo && (
                  <Badge tone="warning" size="md">
                    {t.common.demoBadge}
                  </Badge>
                )}
              </div>
              <h1 className="text-3xl font-bold sm:text-4xl">{instructor.displayName}</h1>
              {instructor.headline && <p className="text-lg text-ink-muted">{instructor.headline}</p>}
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
                {instructor.locationName && (
                  <span className="flex items-center gap-1.5">
                    <MapPin className="size-4" aria-hidden />
                    {instructor.locationName}
                  </span>
                )}
                <span className="flex items-center gap-1.5">
                  <CalendarCheck className="size-4" aria-hidden />
                  {t.instructor.memberSince(formatDate(instructor.memberSince))}
                </span>
              </p>
              <dl className="mt-2 grid gap-3 sm:grid-cols-3">
                {stats.map(({ icon: Icon, label, value }) => (
                  <div key={label} className="flex items-center gap-3 rounded-xl bg-surface p-3 shadow-card">
                    <Icon className="size-5 shrink-0 text-primary-700" aria-hidden />
                    <div className="grid">
                      <dt className="text-xs text-ink-muted">{label}</dt>
                      <dd className="text-sm font-semibold">{value}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          {(instructor.contactOptions.length > 0 || !viewer || viewer.role === "parent") && (
            <Card>
              <CardBody className="grid gap-3">
                <h2 className="font-bold">{t.instructor.contactTitle}</h2>
                {instructor.contactOptions.length > 0 && <ContactLinks options={instructor.contactOptions} />}
                <div>{ask}</div>
              </CardBody>
            </Card>
          )}
        </Container>
      </section>

      <Container className="grid gap-12 py-10">
        {instructor.bio && (
          <section className="grid max-w-3xl gap-3">
            <h2 className="text-2xl font-bold">{t.instructor.aboutTitle}</h2>
            <p className="leading-relaxed text-pretty whitespace-pre-line">{instructor.bio}</p>
          </section>
        )}

        <section className="grid gap-5">
          <h2 className="text-2xl font-bold">{t.instructor.coursesTitle}</h2>
          {courses.length > 0 ? (
            <CourseGrid courses={courses} />
          ) : (
            <EmptyState
              icon={BookOpen}
              title={t.instructor.noCourses}
              className="rounded-xl border border-dashed border-line-strong"
            />
          )}
        </section>

        <section className="grid max-w-3xl gap-4">
          <h2 className="text-2xl font-bold">{t.instructor.reviewsTitle}</h2>
          <RatingSummaryCard summary={reviews.summary} />
          <ReviewList reviews={reviews.reviews} showCourse />
        </section>
      </Container>
    </>
  );
}
