import { expect, test } from "@playwright/test";
import {
  confirmCommand,
  expectNoErrors,
  expectNoHorizontalOverflow,
  signInDemo,
  trackErrors,
} from "./support";

const PAGES = [
  "/admin",
  "/admin/instructors",
  "/admin/courses",
  "/admin/users",
  "/admin/bookings",
  "/admin/finance",
  "/admin/categories",
  "/admin/geography",
  "/admin/pricing",
  "/admin/settings",
  "/admin/reviews",
  "/admin/messages",
  "/admin/audit",
];

test.describe("administrator", () => {
  test("opens every section", async ({ page }, testInfo) => {
    const errors = trackErrors(page);
    await signInDemo(page, 100);
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }), path).toBeVisible();
      await expectNoHorizontalOverflow(page);
    }
    expectNoErrors(errors, testInfo);
  });

  test("approves the pending instructor and records it in the audit log", async ({ page }, testInfo) => {
    const errors = trackErrors(page);
    await signInDemo(page, 100);
    await page.goto("/admin/instructors");
    await page
      .getByRole("link", { name: /أنس جابر/ })
      .first()
      .click();
    await confirmCommand(page, "اعتماد");
    await page.waitForURL(/done=approved/);
    await page.goto("/admin/audit?type=instructor");
    await expect(page.getByText(/اعتماد|اعتُمد/).first()).toBeVisible();
    expectNoErrors(errors, testInfo);
  });

  test("validates settings before saving", async ({ page }) => {
    await signInDemo(page, 100);
    await page.goto("/admin/settings");
    const commission = page.getByLabel(/العمولة/).first();
    await commission.fill("150");
    await page.getByRole("button", { name: "حفظ الإعدادات" }).click();
    await expect(page.getByRole("alert").first()).toBeVisible();
    await expect(page.getByText("تم حفظ الإعدادات.")).toHaveCount(0);
  });
});
