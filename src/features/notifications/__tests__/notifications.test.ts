import { notificationText, safeNotificationLink } from "../domain/notifications";

describe("notification text", () => {
  it("renders known types from their data", () => {
    const text = notificationText({
      type: "booking.confirmed",
      title: "stored",
      body: null,
      data: { course_title: "سباحة", child_name: "زين" },
    });
    expect(text.title).toContain("سباحة");
    expect(text.body).toContain("زين");
  });

  it("keeps the stored body when the template has none (message previews)", () => {
    const text = notificationText({
      type: "message.received",
      title: "stored",
      body: "نص الرسالة",
      data: { sender_name: "مركز" },
    });
    expect(text).toEqual({ title: "رسالة جديدة من مركز", body: "نص الرسالة" });
  });

  it("falls back to the stored text for unknown types", () => {
    expect(notificationText({ type: "future.kind", title: "عنوان", body: null, data: {} })).toEqual({
      title: "عنوان",
      body: "",
    });
  });
});

describe("notification links", () => {
  it("allows in-app paths only", () => {
    expect(safeNotificationLink("/account/bookings/1")).toBe("/account/bookings/1");
    expect(safeNotificationLink("//evil.example")).toBeNull();
    expect(safeNotificationLink("/\\evil.example")).toBeNull();
    expect(safeNotificationLink("https://evil.example")).toBeNull();
    expect(safeNotificationLink(null)).toBeNull();
  });
});
