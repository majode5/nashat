import { messageNotice, messagePreview, messagesBasePath } from "../domain/messaging";
import { moderateMessageSchema, sendMessageSchema, startConversationSchema } from "../validators/messaging";

const uuid = "d0000000-0000-4000-8000-000000005001";

describe("messaging domain", () => {
  it("routes each role to its own area", () => {
    expect(messagesBasePath("parent")).toBe("/account/messages");
    expect(messagesBasePath("instructor")).toBe("/dashboard/messages");
  });

  it("previews a message on one line", () => {
    expect(messagePreview("  مرحبا\n\nكيف   الحال؟ ")).toBe("مرحبا كيف الحال؟");
    expect(messagePreview("أ".repeat(200), 10)).toHaveLength(10);
    expect(messagePreview("أ".repeat(200), 10).endsWith("…")).toBe(true);
  });

  it("explains held and hidden messages only to their sender", () => {
    expect(messageNotice({ mine: true, status: "flagged" })).toBe("held");
    expect(messageNotice({ mine: true, status: "hidden" })).toBe("hidden");
    expect(messageNotice({ mine: true, status: "visible" })).toBeNull();
    expect(messageNotice({ mine: false, status: "flagged" })).toBeNull();
  });
});

describe("messaging validators", () => {
  it("requires a non-empty body of at most 2000 characters", () => {
    expect(sendMessageSchema.safeParse({ conversationId: uuid, body: "  مرحبا " }).data?.body).toBe("مرحبا");
    expect(sendMessageSchema.safeParse({ conversationId: uuid, body: "   " }).success).toBe(false);
    expect(sendMessageSchema.safeParse({ conversationId: uuid, body: "x".repeat(2001) }).success).toBe(false);
    expect(sendMessageSchema.safeParse({ conversationId: "nope", body: "hi" }).success).toBe(false);
  });

  it("treats an empty course as a general question", () => {
    const parsed = startConversationSchema.parse({ instructorId: uuid, courseId: "", body: "سؤال" });
    expect(parsed.courseId).toBeUndefined();
  });

  it("accepts only known moderation actions", () => {
    expect(moderateMessageSchema.safeParse({ messageId: uuid, action: "approve", reason: "" }).success).toBe(
      true,
    );
    expect(moderateMessageSchema.safeParse({ messageId: uuid, action: "delete" }).success).toBe(false);
  });
});
