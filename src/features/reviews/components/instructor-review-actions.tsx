"use client";

import { useActionState, useState } from "react";
import { Flag, Reply } from "lucide-react";
import { Button, FormField, Textarea } from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, fieldValue, idleFormState } from "@/lib/forms";
import { replyReviewAction, reportReviewAction } from "../actions/reviews.actions";
import { REVIEW_COMMENT_MAX_LENGTH } from "../domain/reviewing";

const t = getMessages().reviewing.instructor;

/** Reply to a review and/or report it to the administrators (instructor dashboard). */
export function InstructorReviewActions({
  reviewId,
  reply,
  canReport,
}: {
  reviewId: string;
  reply: string | null;
  canReport: boolean;
}) {
  const [open, setOpen] = useState<"reply" | "report" | null>(null);
  const [replyState, replyAction, replying] = useActionState(replyReviewAction, idleFormState);
  const [reportState, reportAction, reporting] = useActionState(reportReviewAction, idleFormState);

  if (open === "reply") {
    return (
      <form action={replyAction} className="grid gap-3 rounded-lg bg-neutral-50 p-3" noValidate>
        <input type="hidden" name="reviewId" value={reviewId} />
        <FormField
          label={t.replyLabel}
          hint={reply ? t.replyHint : undefined}
          error={fieldError(replyState, "reply")}
        >
          {(control) => (
            <Textarea
              {...control}
              name="reply"
              rows={3}
              maxLength={REVIEW_COMMENT_MAX_LENGTH}
              defaultValue={fieldValue(replyState, "reply", reply ?? "")}
            />
          )}
        </FormField>
        {replyState.status === "error" && !fieldError(replyState, "reply") && (
          <p role="alert" className="text-sm text-danger">
            {replyState.message}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" isLoading={replying}>
            {t.saveReply}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(null)}>
            {t.cancel}
          </Button>
        </div>
      </form>
    );
  }

  if (open === "report") {
    return (
      <form action={reportAction} className="grid gap-3 rounded-lg bg-neutral-50 p-3" noValidate>
        <input type="hidden" name="reviewId" value={reviewId} />
        <FormField
          label={t.reportLabel}
          hint={t.reportHint}
          error={fieldError(reportState, "reason")}
          required
        >
          {(control) => (
            <Textarea
              {...control}
              name="reason"
              rows={2}
              maxLength={1000}
              defaultValue={fieldValue(reportState, "reason")}
            />
          )}
        </FormField>
        {reportState.status === "error" && !fieldError(reportState, "reason") && (
          <p role="alert" className="text-sm text-danger">
            {reportState.message}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" variant="danger" isLoading={reporting}>
            {t.sendReport}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(null)}>
            {t.cancel}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        startIcon={<Reply className="size-4" />}
        onClick={() => setOpen("reply")}
      >
        {reply ? t.editReply : t.reply}
      </Button>
      {canReport && (
        <Button
          type="button"
          size="sm"
          variant="ghost"
          startIcon={<Flag className="size-4" />}
          onClick={() => setOpen("report")}
        >
          {t.report}
        </Button>
      )}
    </div>
  );
}
