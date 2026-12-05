import {
  ageForCourse,
  ageOn,
  bookingTab,
  holdExpiresAt,
  instructorBookingActions,
  isAgeEligible,
  isOnlineOption,
  parentBookingActions,
  paymentSplit,
} from "../domain/booking";

describe("ages", () => {
  it("counts whole years, birthday inclusive", () => {
    expect(ageOn("2018-05-25", "2026-05-24")).toBe(7);
    expect(ageOn("2018-05-25", "2026-05-25")).toBe(8);
    expect(ageOn("2016-02-29", "2026-02-28")).toBe(9);
  });

  it("uses the course start, or today once the course has started", () => {
    expect(ageForCourse("2020-06-01", "2026-06-15", "2026-05-01")).toBe(6);
    expect(ageForCourse("2020-06-01", "2026-05-01", "2026-06-15")).toBe(6);
    expect(ageForCourse("2020-06-01", "2026-05-01", "2026-05-20")).toBe(5);
  });

  it("checks the range inclusively", () => {
    expect(isAgeEligible(5, 5, 8)).toBe(true);
    expect(isAgeEligible(8, 5, 8)).toBe(true);
    expect(isAgeEligible(9, 5, 8)).toBe(false);
  });
});

describe("paymentSplit", () => {
  it("splits by option", () => {
    expect(paymentSplit("full_online", 65000, 13000)).toEqual({ onlineAgorot: 65000, offlineAgorot: 0 });
    expect(paymentSplit("deposit_online", 65000, 13000)).toEqual({
      onlineAgorot: 13000,
      offlineAgorot: 52000,
    });
    expect(paymentSplit("cash", 65000, 13000)).toEqual({ onlineAgorot: 0, offlineAgorot: 65000 });
  });

  it("treats a deposit option without a deposit as fully offline", () => {
    expect(paymentSplit("deposit_online", 65000, null)).toEqual({ onlineAgorot: 0, offlineAgorot: 65000 });
  });
});

describe("holds and options", () => {
  it("adds the hold minutes", () => {
    expect(holdExpiresAt("2026-01-01T10:00:00Z", 30).toISOString()).toBe("2026-01-01T10:30:00.000Z");
  });

  it("knows which options are paid online", () => {
    expect(isOnlineOption("full_online")).toBe(true);
    expect(isOnlineOption("deposit_online")).toBe(true);
    expect(isOnlineOption("cash")).toBe(false);
  });
});

describe("parentBookingActions", () => {
  const now = new Date("2026-01-01T10:10:00Z");
  const held = new Date("2026-01-01T10:30:00Z");

  it("offers payment only while the hold lasts", () => {
    const booking = { status: "pending", paymentStatus: "unpaid", paymentOption: "full_online" } as const;
    expect(parentBookingActions({ ...booking, holdExpiresAt: held }, now)).toEqual({
      pay: true,
      cancel: true,
    });
    expect(
      parentBookingActions({ ...booking, holdExpiresAt: new Date("2026-01-01T10:00:00Z") }, now).pay,
    ).toBe(false);
  });

  it("never offers payment for cash bookings", () => {
    const actions = parentBookingActions(
      { status: "pending", paymentStatus: "unpaid", paymentOption: "cash", holdExpiresAt: null },
      now,
    );
    expect(actions).toEqual({ pay: false, cancel: true });
  });

  it("leaves confirmed or paid bookings to the instructor", () => {
    expect(
      parentBookingActions(
        { status: "confirmed", paymentStatus: "paid", paymentOption: "full_online", holdExpiresAt: held },
        now,
      ),
    ).toEqual({ pay: false, cancel: false });
  });
});

describe("instructorBookingActions", () => {
  it("lets the instructor confirm, reject, cancel and record cash for a pending cash booking", () => {
    expect(
      instructorBookingActions({ status: "pending", paymentStatus: "unpaid", paymentOption: "cash" }),
    ).toEqual({
      confirm: true,
      reject: true,
      cancel: true,
      recordCash: true,
      recordBalance: false,
    });
  });

  it("does not confirm online bookings (payment confirms them)", () => {
    const actions = instructorBookingActions({
      status: "pending",
      paymentStatus: "pending",
      paymentOption: "full_online",
    });
    expect(actions.confirm).toBe(false);
    expect(actions.reject).toBe(true);
    expect(actions.cancel).toBe(false);
  });

  it("records the balance after a deposit", () => {
    const actions = instructorBookingActions({
      status: "confirmed",
      paymentStatus: "deposit_paid",
      paymentOption: "deposit_online",
    });
    expect(actions).toMatchObject({ cancel: true, recordBalance: true, recordCash: false, reject: false });
  });

  it("offers nothing on closed bookings", () => {
    for (const status of ["canceled", "rejected", "completed"] as const) {
      expect(
        Object.values(
          instructorBookingActions({ status, paymentStatus: "paid", paymentOption: "cash" }),
        ).some(Boolean),
      ).toBe(false);
    }
  });
});

it("groups statuses into tabs", () => {
  expect(bookingTab("pending")).toBe("pending");
  expect(bookingTab("confirmed")).toBe("confirmed");
  expect(bookingTab("completed")).toBe("completed");
  expect(bookingTab("canceled")).toBe("closed");
  expect(bookingTab("rejected")).toBe("closed");
});
