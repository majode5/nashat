import { expect, test } from "@playwright/test";
import {
  confirmCommand,
  expectNoErrors,
  expectNoHorizontalOverflow,
  signInDemo,
  trackErrors,
} from "./support";

test.describe("instructor", () => {
  test("creates a course draft and completes it for review", async ({ page }, testInfo) => {
    const errors = trackErrors(page);
    await signInDemo(page, 101);
    await page.goto("/dashboard/courses/new");
    await page.getByLabel("اسم الدورة").fill("رسم للصغار — E2E");
    await page.getByRole("button", { name: "حفظ", exact: true }).click();
    await page.waitForURL(/\/dashboard\/courses\/[0-9a-f-]{36}/);

    await page
      .getByLabel("تفاصيل الدورة")
      .fill("دورة رسم ممتعة للأطفال الصغار نتعلم فيها الألوان والأشكال خطوة بخطوة.");
    await page.getByLabel("التصنيف").selectOption("drawing-arts");
    await page.getByLabel("البلدة").selectOption("zemer");
    await page.getByLabel("اسم المكان").fill("المركز الثقافي");
    await page.getByLabel("من عمر").fill("5");
    await page.getByLabel("حتى عمر").fill("8");
    await page.getByLabel("سعر الدورة كاملة (₪)").fill("350");
    await page.getByLabel("عدد الأماكن").fill("12");
    const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
    await page.getByLabel("تاريخ البداية").fill(day(30));
    await page.getByLabel("تاريخ النهاية").fill(day(90));
    await page.getByRole("button", { name: "إضافة لقاء" }).click();
    await page.getByRole("button", { name: "استخدم هذا العدد" }).click();
    await page.locator('input[type="file"]').setInputFiles("tests/e2e/fixtures/cover.jpg");
    await page.getByRole("button", { name: "حفظ وإرسال للمراجعة" }).click();
    await expect(page.getByText("تم إرسال الدورة لمراجعة الإدارة.")).toBeVisible();
    await expectNoHorizontalOverflow(page);
    expectNoErrors(errors, testInfo);
  });

  test("confirms a cash booking request", async ({ page }, testInfo) => {
    const errors = trackErrors(page);
    await signInDemo(page, 101);
    await page.goto("/dashboard/bookings");
    await expectNoHorizontalOverflow(page);
    await confirmCommand(page, "تأكيد التسجيل");
    await page.waitForURL(/done=/);
    await expect(page.getByRole("alert").or(page.getByRole("status")).first()).toBeVisible();
    for (const path of [
      "/dashboard",
      "/dashboard/finance",
      "/dashboard/subscription",
      "/dashboard/reviews",
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoHorizontalOverflow(page);
    }
    expectNoErrors(errors, testInfo);
  });
});
