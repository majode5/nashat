import {
  formatDateTime,
  formatAgeRange,
  formatDate,
  formatDayOfWeek,
  formatPrice,
  formatTime,
  parseIsoDate,
  todayIsoDate,
} from "./index";

describe("formatting (Arabic, Western digits)", () => {
  it("formats agorot as shekels with the ₪ sign and no bidi control characters", () => {
    const price = formatPrice(50_000);
    expect(price).toContain("500");
    expect(price).toContain("₪");
    expect(price).not.toMatch(/[‎‏؜]/);
    expect(formatPrice(12_550)).toContain("125.50");
  });

  it("uses Western digits", () => {
    expect(formatDate("2027-01-10")).toMatch(/10/);
    expect(formatDate("2027-01-10")).toMatch(/2027/);
  });

  it("does not shift calendar dates across time zones", () => {
    expect(parseIsoDate("2027-03-01").getUTCDate()).toBe(1);
    expect(() => parseIsoDate("01/03/2027")).toThrow(RangeError);
  });

  it("names weekdays with Sunday as day 0", () => {
    expect(formatDayOfWeek(0)).toBe("الأحد");
    expect(formatDayOfWeek(5)).toBe("الجمعة");
    expect(formatDayOfWeek(6)).toBe("السبت");
  });

  it("formats times as 24-hour HH:MM", () => {
    expect(formatTime("17:30:00")).toBe("17:30");
    expect(() => formatTime("5pm")).toThrow(RangeError);
  });

  it("formats age ranges with the correct Arabic noun form", () => {
    expect(formatAgeRange(6, 10)).toBe("6–10 سنوات");
    expect(formatAgeRange(8, 14)).toBe("8–14 سنة");
  });
});

describe("todayIsoDate", () => {
  it("uses the Israel time zone", () => {
    // 22:30 UTC on Dec 31 is already Jan 1 in Israel (UTC+2).
    expect(todayIsoDate(new Date("2026-12-31T22:30:00Z"))).toBe("2027-01-01");
    expect(todayIsoDate(new Date("2026-12-05T10:00:00Z"))).toBe("2026-12-05");
  });
});

describe("formatDateTime", () => {
  it("shows the date and the local clock time of an instant", () => {
    const text = formatDateTime("2027-01-10T12:35:00Z");
    expect(text).toContain("2027");
    expect(text.endsWith("14:35")).toBe(true); // Asia/Jerusalem is UTC+2 in January
  });
});
