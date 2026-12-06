import {
  INSTRUCTOR_ACTION_STATUS,
  accountActions,
  balanceActions,
  bpsToPercentText,
  courseActionNeedsReason,
  courseModerationActions,
  instructorActionNeedsReason,
  instructorActions,
  isAdminCourseTab,
  isUserRole,
  parseIntegerList,
  percentTextToBps,
  toLocalizedText,
} from "../domain/admin";

describe("instructor moderation rules", () => {
  it("offers the transitions the database allows", () => {
    expect(instructorActions("pending")).toEqual(["approve", "reject"]);
    expect(instructorActions("rejected")).toEqual(["approve"]);
    expect(instructorActions("approved")).toEqual(["suspend"]);
    expect(instructorActions("suspended")).toEqual(["reinstate"]);
    expect(INSTRUCTOR_ACTION_STATUS.reinstate).toBe("approved");
  });

  it("requires a reason only to reject or suspend", () => {
    expect(instructorActionNeedsReason("reject")).toBe(true);
    expect(instructorActionNeedsReason("suspend")).toBe(true);
    expect(instructorActionNeedsReason("approve")).toBe(false);
    expect(instructorActionNeedsReason("reinstate")).toBe(false);
  });
});

describe("course moderation rules", () => {
  it("offers actions by status", () => {
    expect(courseModerationActions("pending_approval")).toEqual(["approve", "reject", "suspend"]);
    expect(courseModerationActions("published")).toEqual(["suspend"]);
    expect(courseModerationActions("full")).toEqual(["suspend"]);
    expect(courseModerationActions("suspended")).toEqual(["reinstate"]);
    expect(courseModerationActions("draft")).toEqual([]);
    expect(courseModerationActions("archived")).toEqual([]);
  });

  it("requires a reason to reject or suspend", () => {
    expect(courseActionNeedsReason("reject")).toBe(true);
    expect(courseActionNeedsReason("approve")).toBe(false);
  });

  it("validates list tabs", () => {
    expect(isAdminCourseTab("pending")).toBe(true);
    expect(isAdminCourseTab("toString")).toBe(false);
    expect(isAdminCourseTab(undefined)).toBe(false);
  });
});

describe("accounts and balances", () => {
  it("never offers actions on the administrator's own account", () => {
    expect(accountActions({ id: "a", status: "active" }, "a")).toEqual([]);
    expect(accountActions({ id: "b", status: "active" }, "a")).toEqual(["suspend"]);
    expect(accountActions({ id: "b", status: "suspended" }, "a")).toEqual(["reactivate"]);
    expect(isUserRole("admin")).toBe(true);
    expect(isUserRole("root")).toBe(false);
  });

  it("pays out positive balances and collects negative ones", () => {
    expect(balanceActions(500)).toEqual({ payout: true, receive: false });
    expect(balanceActions(-500)).toEqual({ payout: false, receive: true });
    expect(balanceActions(0)).toEqual({ payout: false, receive: false });
  });
});

describe("settings conversions", () => {
  it("converts commission between basis points and percent", () => {
    expect(bpsToPercentText(1000)).toBe("10");
    expect(bpsToPercentText(1250)).toBe("12.5");
    expect(percentTextToBps("10")).toBe(1000);
    expect(percentTextToBps("12,5")).toBe(1250);
    expect(percentTextToBps("12.345")).toBeNull();
    expect(percentTextToBps("101")).toBeNull();
    expect(percentTextToBps("-1")).toBeNull();
    expect(percentTextToBps("")).toBeNull();
    expect(percentTextToBps("abc")).toBeNull();
  });

  it("parses reminder day lists (Latin or Arabic commas)", () => {
    expect(parseIntegerList("30, 7, 1")).toEqual([30, 7, 1]);
    expect(parseIntegerList("30، 7")).toEqual([30, 7]);
    expect(parseIntegerList("")).toEqual([]);
    expect(parseIntegerList("7, x")).toBeNull();
    expect(parseIntegerList("0")).toBeNull();
  });

  it("builds localized names, keeping only filled locales", () => {
    expect(toLocalizedText({ ar: " كفر قرع ", he: "", en: "Kafr Qara" })).toEqual({
      ar: "كفر قرع",
      en: "Kafr Qara",
    });
  });
});
