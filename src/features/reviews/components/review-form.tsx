"use client";

import { useActionState, useState } from "react";
import { Star } from "lucide-react";
import { FormAlert } from "@/components/shared";
import { Button, FormField, Textarea } from "@/components/ui";
import { getMessages } from "@/i18n";
import { fieldError, fieldValue, idleFormState } from "@/lib/forms";
import { cn } from "@/utils/cn";
import { submitReviewAction } from "../actions/reviews.actions";
import { REVIEW_COMMENT_MAX_LENGTH, REVIEW_RATINGS } from "../domain/reviewing";
import type { MyReview } from "../types";

const t = getMessages().reviewing.form;

/** The parent's review of a course: 1–5 stars (native radio buttons) and an optional comment. */
export function ReviewForm({ bookingId, review }: { bookingId: string; review: MyReview | null }) {
  const [state, formAction, pending] = useActionState(submitReviewAction, idleFormState);
  const initial = Number(fieldValue(state, "rating", review ? String(review.rating) : "0"));
  const [rating, setRating] = useState(initial);
  const ratingError = fieldError(state, "rating");

  return (
    <form action={formAction} className="grid gap-4" noValidate>
      <input type="hidden" name="bookingId" value={bookingId} />
      <fieldset className="grid gap-2" aria-describedby={ratingError ? "rating-error" : undefined}>
        <legend className="mb-1 text-sm font-medium">
          {t.rating} <span className="text-danger">*</span>
        </legend>
        <div className="flex gap-1">
          {REVIEW_RATINGS.map((value) => (
            <label
              key={value}
              className="cursor-pointer rounded-md p-1 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-400"
            >
              <input
                type="radio"
                name="rating"
                value={value}
                className="sr-only"
                defaultChecked={value === initial}
                onChange={() => setRating(value)}
              />
              <Star
                className={cn("size-8", value <= rating ? "text-amber-400" : "text-neutral-300")}
                fill="currentColor"
                strokeWidth={0}
                aria-hidden
              />
              <span className="sr-only">{t.stars(value)}</span>
            </label>
          ))}
        </div>
        {ratingError && (
          <p id="rating-error" className="text-sm text-danger">
            {ratingError}
          </p>
        )}
      </fieldset>
      <FormField label={t.comment} hint={t.commentHint} error={fieldError(state, "comment")}>
        {(control) => (
          <Textarea
            {...control}
            name="comment"
            rows={4}
            maxLength={REVIEW_COMMENT_MAX_LENGTH}
            defaultValue={fieldValue(state, "comment", review?.comment ?? "")}
          />
        )}
      </FormField>
      <p className="text-xs text-ink-muted">{t.hint}</p>
      <FormAlert
        state={
          state.status === "error" && state.fieldErrors && Object.keys(state.fieldErrors).length
            ? idleFormState
            : state
        }
      />
      <div>
        <Button type="submit" isLoading={pending}>
          {review ? t.update : t.submit}
        </Button>
      </div>
    </form>
  );
}
