import { z } from "zod";
import { getMessages } from "@/i18n";
import { REVIEW_COMMENT_MAX_LENGTH } from "../domain/reviewing";

const t = getMessages().reviewing.errors;
const optionalText = (max: number, message: string) =>
  z.preprocess(
    (value) => (typeof value === "string" ? value.trim() : value),
    z.string().max(max, { error: message }).optional().default(""),
  );

export const submitReviewSchema = z.object({
  bookingId: z.uuid(),
  rating: z.coerce
    .number({ error: t.rating })
    .int({ error: t.rating })
    .min(1, { error: t.rating })
    .max(5, { error: t.rating }),
  comment: optionalText(REVIEW_COMMENT_MAX_LENGTH, t.commentTooLong),
});
export type SubmitReviewInput = z.infer<typeof submitReviewSchema>;

export const replyReviewSchema = z.object({
  reviewId: z.uuid(),
  reply: optionalText(REVIEW_COMMENT_MAX_LENGTH, t.commentTooLong),
});
export type ReplyReviewInput = z.infer<typeof replyReviewSchema>;

export const reportReviewSchema = z.object({
  reviewId: z.uuid(),
  reason: z.string({ error: t.reason }).trim().min(1, { error: t.reason }).max(1000),
});
export type ReportReviewInput = z.infer<typeof reportReviewSchema>;

export const moderateReviewSchema = z.object({
  reviewId: z.uuid(),
  action: z.enum(["hide", "publish", "dismiss"]),
  reason: z.preprocess((value) => (value === "" ? undefined : value), z.string().trim().max(1000).optional()),
});
export type ModerateReviewInput = z.infer<typeof moderateReviewSchema>;
