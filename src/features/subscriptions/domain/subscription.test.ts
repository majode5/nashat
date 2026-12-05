import type { InstructorSubscription } from "../types";
import { daysUntil, hasListingAccess, planFitsUsage, remainingCourseSlots } from "./subscription";

const now = new Date("2026-12-05T10:00:00Z");
const sub = (patch: Partial<InstructorSubscription>): InstructorSubscription => ({
  id: "s",
  status: "trialing",
  plan: { code: "standard", name: "قياسي", description: null, maxActiveCourses: 5, monthlyPriceAgorot: 2000 },
  trialStartsAt: "2026-11-01T00:00:00Z",
  trialEndsAt: "2027-05-01T00:00:00Z",
  currentPeriodEnd: null,
  cancelAtPeriodEnd: false,
  bookingAddonActive: false,
  ...patch,
});

describe("subscription rules", () => {
  it("grants listing access during a running trial or an active period only", () => {
    expect(hasListingAccess(sub({}), now)).toBe(true);
    expect(hasListingAccess(sub({ trialEndsAt: "2026-12-05T09:00:00Z" }), now)).toBe(false);
    expect(hasListingAccess(sub({ status: "active", currentPeriodEnd: null }), now)).toBe(true);
    expect(hasListingAccess(sub({ status: "active", currentPeriodEnd: "2026-12-01T00:00:00Z" }), now)).toBe(
      false,
    );
    expect(hasListingAccess(sub({ status: "past_due" }), now)).toBe(false);
    expect(hasListingAccess(null, now)).toBe(false);
  });

  it("counts days left, rounding up", () => {
    expect(daysUntil("2026-12-15T10:00:00Z", now)).toBe(10);
    expect(daysUntil("2026-12-05T12:00:00Z", now)).toBe(1);
    expect(daysUntil("2026-12-04T10:00:00Z", now)).toBe(-1);
  });

  it("computes plan headroom", () => {
    expect(remainingCourseSlots(5, 3)).toBe(2);
    expect(remainingCourseSlots(1, 3)).toBe(0);
    expect(remainingCourseSlots(null, 30)).toBeNull();
    expect(planFitsUsage(1, 2)).toBe(false);
    expect(planFitsUsage(5, 5)).toBe(true);
    expect(planFitsUsage(null, 99)).toBe(true);
  });
});
