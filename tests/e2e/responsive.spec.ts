import { expect, test } from "@playwright/test";
import { demoId, expectNoHorizontalOverflow, signInDemo } from "./support";

const WIDTHS = [360, 768, 1280];
const PUBLIC = ["/", "/courses", `/courses/${demoId(1001)}`, "/login", "/register"];
const BY_ROLE: Record<number, string[]> = {
  206: [
    "/account",
    "/account/bookings",
    "/account/messages",
    `/account/messages/${demoId(5001)}`,
    "/notifications",
  ],
  101: [
    "/dashboard",
    "/dashboard/courses",
    "/dashboard/bookings",
    "/dashboard/messages",
    "/dashboard/finance",
  ],
  100: ["/admin", "/admin/bookings", "/admin/finance", "/admin/audit"],
};

test.describe("responsive layout", () => {
  for (const width of WIDTHS) {
    test(`no sideways scrolling at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of PUBLIC) {
        await page.goto(path);
        await expect(page.locator("main")).toBeVisible();
        await expectNoHorizontalOverflow(page);
      }
      for (const [user, paths] of Object.entries(BY_ROLE)) {
        await signInDemo(page, Number(user));
        for (const path of paths) {
          await page.goto(path);
          await expectNoHorizontalOverflow(page);
        }
      }
    });
  }
});
