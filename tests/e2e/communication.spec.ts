import { expect, test } from "@playwright/test";
import { demoId, expectNoErrors, signInDemo, trackErrors } from "./support";

const PHONE = "050-123 4567";

test.describe("messages, notifications and reviews", () => {
  test("parent asks, contact details are held until an administrator approves", async ({
    page,
  }, testInfo) => {
    const errors = trackErrors(page);

    // Administrator turns on the contact restriction.
    await signInDemo(page, 100);
    await page.goto("/admin/settings");
    await page.getByLabel("تقييد مشاركة أرقام وروابط خارجية في الرسائل").check();
    await page.getByRole("button", { name: "حفظ الإعدادات" }).click();
    await expect(page.getByText("تم حفظ الإعدادات.")).toBeVisible();

    // Parent: a normal message, then one with a phone number.
    await signInDemo(page, 206);
    await page.goto(`/account/messages/${demoId(5001)}`);
    await page.getByLabel("رسالتك").fill("هل يوجد موقف سيارات قريب؟");
    await page.getByRole("button", { name: "إرسال" }).click();
    await expect(page.getByText("أُرسلت الرسالة.")).toBeVisible();
    await expect(page.getByLabel("رسالتك")).toHaveValue("");
    await page.getByLabel("رسالتك").fill(`اتصل بي على ${PHONE}`);
    await page.getByRole("button", { name: "إرسال" }).click();
    await expect(page.getByText("وستصل بعد مراجعة الإدارة").first()).toBeVisible();

    // Instructor: sees the first message, not the held one; replies.
    await signInDemo(page, 101);
    await page.goto(`/dashboard/messages/${demoId(5001)}`);
    await expect(page.getByText("هل يوجد موقف سيارات قريب؟")).toBeVisible();
    await expect(page.getByText(PHONE)).toHaveCount(0);
    await page.getByLabel("رسالتك").fill("نعم، بجانب القاعة.");
    await page.getByRole("button", { name: "إرسال" }).click();
    await expect(page.getByText("أُرسلت الرسالة.")).toBeVisible();

    // Administrator approves the held message.
    await signInDemo(page, 100);
    await page.goto("/admin/messages");
    const held = page.locator("li", { hasText: PHONE });
    // The number is isolated left-to-right so "050-123 4567" keeps its order in Arabic text.
    await expect(held.locator('bdi[dir="ltr"]', { hasText: PHONE })).toHaveText(PHONE);
    await held.getByRole("button", { name: "السماح بالرسالة" }).click();
    await held.getByRole("button", { name: "تأكيد" }).click();
    await expect(page.getByText("وصلت الرسالة للطرف الآخر.")).toBeVisible();

    // Instructor now sees it, and was notified.
    await signInDemo(page, 101);
    await page.goto(`/dashboard/messages/${demoId(5001)}`);
    await expect(page.locator('bdi[dir="ltr"]', { hasText: PHONE })).toBeVisible();
    expectNoErrors(errors, testInfo);
  });

  test("a parent's first question opens a new conversation", async ({ page }, testInfo) => {
    const errors = trackErrors(page);
    await signInDemo(page, 206);
    await page.goto(`/courses/${demoId(1003)}`);
    await page.getByRole("button", { name: "اسأل المدرّب" }).click();
    await page.getByRole("button", { name: "إرسال السؤال" }).click();
    await expect(page.getByText("اكتب رسالة.").first()).toBeVisible();
    await page.getByLabel("رسالتك").fill("هل الدورة مناسبة لطفل عمره 8 سنوات؟");
    await page.getByRole("button", { name: "إرسال السؤال" }).click();
    await page.waitForURL(/\/account\/messages\/[0-9a-f-]{36}$/);
    await expect(page.getByText("هل الدورة مناسبة لطفل عمره 8 سنوات؟")).toBeVisible();
    expectNoErrors(errors, testInfo);
  });

  test("review: parent rates, instructor replies and reports, administrator hides", async ({
    page,
  }, testInfo) => {
    const errors = trackErrors(page);
    await signInDemo(page, 206);
    await page.goto("/notifications");
    await page
      .getByRole("button", { name: /كيف كانت/ })
      .first()
      .click();
    await page.waitForURL(new RegExp(`/account/bookings/${demoId(7001)}`));
    await page.getByRole("button", { name: "نشر التقييم" }).click();
    await expect(page.getByText("اختر عدد النجوم.").first()).toBeVisible();
    await page.locator("label", { hasText: "4 من 5" }).click();
    await page.getByRole("textbox", { name: /^رأيك/ }).fill("المدرّب صبور والمجموعة صغيرة.");
    await page.getByRole("button", { name: "نشر التقييم" }).click();
    await expect(page.getByText("شكرًا! نُشر تقييمك.")).toBeVisible();

    await signInDemo(page, 101);
    await page.goto("/dashboard/reviews");
    const card = page.locator("article", { hasText: "المدرّب صبور والمجموعة صغيرة." });
    await card.getByRole("button", { name: "ردّ" }).click();
    await card.getByLabel("ردّك (يظهر للجميع)").fill("شكرًا لكم!");
    await card.getByRole("button", { name: "حفظ الرد" }).click();
    await expect(page.getByText("تم حفظ الرد.")).toBeVisible();
    const again = page.locator("article", { hasText: "المدرّب صبور والمجموعة صغيرة." });
    await again.getByRole("button", { name: "إبلاغ الإدارة" }).click();
    await again.getByLabel("لماذا يجب مراجعة هذا التقييم؟").fill("بلاغ تجريبي من الاختبار.");
    await again.getByRole("button", { name: "إرسال البلاغ" }).click();
    await expect(page.getByText("أُرسل البلاغ للإدارة.")).toBeVisible();

    await signInDemo(page, 100);
    await page.goto("/admin/reviews?tab=reported");
    const reported = page.locator("li", { hasText: "بلاغ تجريبي من الاختبار." });
    await reported.getByRole("button", { name: "إخفاء" }).click();
    await reported.getByLabel(/السبب/).fill("اختبار الإخفاء.");
    await reported.getByRole("button", { name: "تأكيد" }).click();
    await expect(page.getByText("تم إخفاء التقييم.")).toBeVisible();

    await signInDemo(page, 206);
    await page.goto(`/account/bookings/${demoId(7001)}`);
    await expect(page.getByText(/أخفت إدارة المنصة تقييمك: اختبار الإخفاء\./)).toBeVisible();
    expectNoErrors(errors, testInfo);
  });
});
