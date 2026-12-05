import {
  parseWeeklySchedule,
  pricePerSession,
  scheduleDays,
  seatsState,
  slotDurationMinutes,
} from "./schedule";

describe("course schedule helpers", () => {
  it("parses, normalizes and sorts schedule JSON", () => {
    const slots = parseWeeklySchedule([
      { day: 3, start: "17:00:00", end: "18:30:00" },
      { day: 0, start: "16:00", end: "17:00" },
      { day: 9, start: "16:00", end: "17:00" },
      { day: 1, start: "bad", end: "17:00" },
      null,
    ]);
    expect(slots).toEqual([
      { day: 0, start: "16:00", end: "17:00" },
      { day: 3, start: "17:00", end: "18:30" },
    ]);
    expect(parseWeeklySchedule("nope")).toEqual([]);
  });

  it("computes durations and distinct days", () => {
    expect(slotDurationMinutes({ day: 0, start: "16:15", end: "17:45" })).toBe(90);
    expect(
      scheduleDays([
        { day: 4, start: "10:00", end: "11:00" },
        { day: 1, start: "10:00", end: "11:00" },
        { day: 4, start: "15:00", end: "16:00" },
      ]),
    ).toEqual([1, 4]);
  });

  it("classifies seat availability", () => {
    expect(seatsState(10, 20)).toBe("available");
    expect(seatsState(3, 20)).toBe("limited");
    expect(seatsState(4, 20)).toBe("limited");
    expect(seatsState(0, 20)).toBe("full");
    expect(seatsState(5, 20, "full")).toBe("full");
  });

  it("computes the average price per session", () => {
    expect(pricePerSession(65_000, 20)).toBe(3250);
    expect(pricePerSession(1000, 0)).toBeNull();
  });
});
