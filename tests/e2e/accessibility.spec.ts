import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { demoId, signInDemo } from "./support";

/** Serious and critical WCAG 2.1 A/AA violations fail the test. */
async function audit(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const blocking = result.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    blocking.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`),
    page.url(),
  ).toEqual([]);
}

test.describe("accessibility (axe)", () => {
  test("public pages", async ({ page }) => {
    for (const path of ["/", "/courses", `/courses/${demoId(1001)}`, "/login", "/register"]) {
      await page.goto(path);
      await audit(page);
    }
  });

  test("signed-in pages", async ({ page }) => {
    await signInDemo(page, 206);
    for (const path of [
      "/account",
      "/account/bookings",
      `/account/messages/${demoId(5001)}`,
      "/notifications",
    ]) {
      await page.goto(path);
      await audit(page);
    }
    await signInDemo(page, 101);
    for (const path of ["/dashboard", "/dashboard/courses/new", "/dashboard/reviews"]) {
      await page.goto(path);
      await audit(page);
    }
    await signInDemo(page, 100);
    for (const path of ["/admin", "/admin/settings", "/admin/reviews"]) {
      await page.goto(path);
      await audit(page);
    }
  });
});
