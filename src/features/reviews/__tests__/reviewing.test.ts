import { adminReviewActions, isAdminReviewTab, reviewerDisplayName } from "../domain/reviewing";
import { moderateReviewSchema, reportReviewSchema, submitReviewSchema } from "../validators/reviewing";

const uuid = "d0000000-0000-4000-8000-000000007001";

describe("reviewing domain", () => {
  it("shows the first name and the last name's initial only", () => {
    expect(reviewerDisplayName("نور الهدى عيسى")).toBe("نور ع.");
    expect(reviewerDisplayName("  سامر   بكر ")).toBe("سامر ب.");
    expect(reviewerDisplayName("ليان")).toBe("ليان");
    expect(reviewerDisplayName("")).toBe("");
  });

  it("offers the decisions that fit the review's state", () => {
    expect(adminReviewActions({ status: "published", reportedAt: null })).toEqual(["hide"]);
    expect(adminReviewActions({ status: "published", reportedAt: "2026-12-01" })).toEqual([
      "hide",
      "dismiss",
    ]);
    expect(adminReviewActions({ status: "hidden", reportedAt: null })).toEqual(["publish"]);
  });

  it("recognizes the admin tabs", () => {
    expect(isAdminReviewTab("reported")).toBe(true);
    expect(isAdminReviewTab("other")).toBe(false);
  });
});

describe("reviewing validators", () => {
  it("requires 1–5 stars and accepts an empty comment", () => {
    expect(submitReviewSchema.parse({ bookingId: uuid, rating: "5", comment: " " })).toEqual({
      bookingId: uuid,
      rating: 5,
      comment: "",
    });
    expect(submitReviewSchema.safeParse({ bookingId: uuid, rating: "0" }).success).toBe(false);
    expect(submitReviewSchema.safeParse({ bookingId: uuid }).success).toBe(false);
    expect(
      submitReviewSchema.safeParse({ bookingId: uuid, rating: 3, comment: "x".repeat(2001) }).success,
    ).toBe(false);
  });

  it("requires a report reason", () => {
    expect(reportReviewSchema.safeParse({ reviewId: uuid, reason: "  " }).success).toBe(false);
  });

  it("accepts only known moderation actions", () => {
    expect(moderateReviewSchema.safeParse({ reviewId: uuid, action: "dismiss", reason: "" }).success).toBe(
      true,
    );
    expect(moderateReviewSchema.safeParse({ reviewId: uuid, action: "delete" }).success).toBe(false);
  });
});
