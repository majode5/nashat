import { EyeOff, Flag, MessageSquareQuote, RotateCcw, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, EmptyState, RatingStars } from "@/components/ui";
import {
  AdminCommandForm,
  AdminPageHeader,
  AdminPagination,
  DemoBadge,
  DoneAlert,
  FilterTabs,
  adminHref,
} from "@/features/administration";
import { ADMIN_PAGE_SIZE } from "@/features/administration/server";
import {
  ADMIN_REVIEW_TABS,
  adminReviewActions,
  isAdminReviewTab,
  moderateReviewAction,
  type AdminReviewTab,
} from "@/features/reviews";
import { getAdminReviews } from "@/features/reviews/server";
import { getMessages } from "@/i18n";
import { formatDate } from "@/utils/format";
import { currentHref, pageParam, param, type SearchParams } from "../_lib/params";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: getMessages().admin.moderation.reviewsTitle };

const ICONS = {
  hide: <EyeOff className="size-4" />,
  publish: <RotateCcw className="size-4" />,
  dismiss: <X className="size-4" />,
};

export default async function AdminReviewsPage({ searchParams }: { searchParams: SearchParams }) {
  const t = getMessages().admin.moderation;
  const params = await searchParams;
  const tab: AdminReviewTab = isAdminReviewTab(param(params.tab))
    ? (param(params.tab) as AdminReviewTab)
    : "reported";
  const page = pageParam(params.page);
  const { reviews, total } = await getAdminReviews(tab, page, ADMIN_PAGE_SIZE);
  const returnTo = currentHref("/admin/reviews", params);

  return (
    <div className="grid grid-cols-1 gap-6">
      <AdminPageHeader title={t.reviewsTitle} subtitle={t.reviewsSubtitle} />
      <DoneAlert done={params.done} messages={t.reviewDone} />
      <FilterTabs
        label={t.reviewsTitle}
        current={tab}
        tabs={ADMIN_REVIEW_TABS.map((value) => ({
          value,
          label: t.reviewTabs[value],
          href: adminHref("/admin/reviews", { tab: value }),
        }))}
      />
      {reviews.length === 0 ? (
        <EmptyState icon={MessageSquareQuote} title={getMessages().admin.common.empty} />
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {reviews.map((review) => (
            <li key={review.id} className="grid min-w-0 gap-3 rounded-xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="grid min-w-0 gap-0.5">
                  <p className="text-sm break-words text-ink-muted">
                    {t.by(review.parentName, review.instructorName)}
                  </p>
                  <Link
                    href={`/admin/courses/${review.courseId}`}
                    className="font-semibold break-words hover:underline"
                  >
                    {review.courseTitle}
                  </Link>
                  <span className="text-xs text-ink-subtle">{formatDate(new Date(review.createdAt))}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {review.status === "hidden" && (
                    <Badge tone="danger">{getMessages().reviewing.instructor.hiddenBadge}</Badge>
                  )}
                  {review.reportedAt && (
                    <Badge tone="warning">
                      <Flag className="me-1 inline size-3" aria-hidden />
                      {getMessages().reviewing.instructor.reportedBadge}
                    </Badge>
                  )}
                  <DemoBadge show={review.isDemo} />
                  <RatingStars value={review.rating} />
                </div>
              </div>
              {review.comment && (
                <p className="leading-relaxed break-words whitespace-pre-wrap">{review.comment}</p>
              )}
              {review.instructorReply && (
                <p className="rounded-lg border-s-4 border-primary-300 bg-primary-50/60 px-3 py-2 text-sm break-words">
                  {review.instructorReply}
                </p>
              )}
              {review.reportReason && (
                <p className="rounded-lg bg-warning-soft px-3 py-2 text-sm break-words">
                  {t.reportedBy(review.reportReason)}
                </p>
              )}
              {review.status === "hidden" && review.moderationReason && (
                <p className="text-sm break-words text-ink-muted">
                  {t.hiddenBecause(review.moderationReason)}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {adminReviewActions(review).map((action) => (
                  <AdminCommandForm
                    key={action}
                    action={moderateReviewAction}
                    hidden={{ reviewId: review.id, action, returnTo }}
                    label={t.reviewActions[action]}
                    question={t.reviewQuestions[action]}
                    variant={action === "hide" ? "danger" : "outline"}
                    icon={ICONS[action]}
                    fields={action === "hide" ? ["reason"] : ["reasonOptional"]}
                  />
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      <AdminPagination
        page={page}
        total={total}
        pageSize={ADMIN_PAGE_SIZE}
        hrefFor={(p) => adminHref("/admin/reviews", { tab, page: p })}
      />
    </div>
  );
}
