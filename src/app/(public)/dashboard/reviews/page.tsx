import { MessageSquareQuote } from "lucide-react";
import type { Metadata } from "next";
import { Alert, EmptyState } from "@/components/ui";
import { InstructorReviewCard } from "@/features/reviews";
import { getMyInstructorReviews } from "@/features/reviews/server";
import { getMessages } from "@/i18n";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().reviewing.instructor.title };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function InstructorReviewsPage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages().reviewing.instructor;
  const reviews = await getMyInstructorReviews();
  const { done } = await searchParams;
  const doneText = done === "replySaved" ? t.replySaved : done === "reported" ? t.reported : null;

  return (
    <div className="grid grid-cols-1 gap-6">
      <header className="grid gap-1">
        <h1 className="text-2xl font-bold sm:text-3xl">{t.title}</h1>
        <p className="text-ink-muted">{t.subtitle}</p>
      </header>
      {doneText && <Alert tone="success">{doneText}</Alert>}
      {reviews.length === 0 ? (
        <EmptyState icon={MessageSquareQuote} title={t.empty} />
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {reviews.map((review) => (
            <InstructorReviewCard key={review.id} review={review} />
          ))}
        </div>
      )}
    </div>
  );
}
