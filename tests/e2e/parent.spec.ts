import { expect, test } from "@playwright/test";
import {
  demoId,
  expectNoErrors,
  expectNoHorizontalOverflow,
  signIn,
  signInDemo,
  trackErrors,
} from "./support";

test.describe("parent", () => {
  test("registers, adds a child, signs out and back in", async ({ page }, testInfo) => {
    const errors = trackErrors(page);
    const email = `e2e-${Date.now()}@example.com`;
    await page.goto("/register");
    await page.getByRole("button", { name: "إنشاء الحساب" }).click();
    await expect(page.getByRole("alert").first()).toBeVisible(); // validation errors in place

    await page.getByLabel("الاسم الكامل").fill("سلمى مصاروة");
    await page.getByLabel("البريد الإلكتروني").fill(email);
    await page.getByLabel("رقم الهاتف").fill("050-1234567");
    await page.getByLabel("البلدة").selectOption({ index: 1 });
    await page.getByRole("textbox", { name: "كلمة المرور", exact: true }).fill("abc12345");
    await page.getByLabel("تأكيد كلمة المرور").fill("abc12345");
    await page.getByRole("button", { name: "إنشاء الحساب" }).click();
    await page.waitForURL(/\/account/);

    await page.goto("/account/children");
    await page.getByLabel("الاسم الأول").fill("ليان");
    await page.getByLabel("تاريخ الميلاد").fill("2018-03-14");
    await page.getByRole("button", { name: "إضافة طفل" }).click();
    await expect(page.getByText("تمت إضافة الطفل.")).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.getByLabel("قائمة الحساب").click();
    await page.getByRole("button", { name: "تسجيل الخروج" }).click();
    await expect(page.getByRole("link", { name: "دخول" }).first()).toBeVisible();

    await signIn(page, email, "abc12345");
    await page.goto("/account/children");
    await expect(page.getByText("ليان", { exact: true })).toBeVisible();
    expectNoErrors(errors, testInfo);
  });

  test("books a course, pays on the simulated checkout and sees it confirmed", async ({ page }, testInfo) => {
    const errors = trackErrors(page);
    await signInDemo(page, 206);
    await page.goto(`/courses/${demoId(1001)}/book`);
    await page.getByLabel("زين").check();
    await page.locator('input[name="consent"]').check();
    await page.getByRole("button", { name: "متابعة إلى الدفع" }).click();
    await page.waitForURL(/\/checkout\/simulated\//);
    await expect(page.getByText("دفع تجريبي").first()).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.getByRole("button", { name: "إتمام الدفع (نجاح)" }).click();
    await page.waitForURL(/\/account\/bookings\/.+payment=success/);
    await expect(page.getByText("مؤكَّد").or(page.getByText("مؤكد")).first()).toBeVisible();
    expectNoErrors(errors, testInfo);
  });
});
