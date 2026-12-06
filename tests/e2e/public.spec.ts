import { expect, test } from "@playwright/test";
import { demoId, expectNoErrors, expectNoHorizontalOverflow, trackErrors } from "./support";

test.describe("visitor", () => {
  test("searches the marketplace and opens a course and its instructor", async ({ page }, testInfo) => {
    const errors = trackErrors(page);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expectNoHorizontalOverflow(page);

    await page.goto("/courses?q=سباحة");
    await expect(page.getByRole("link", { name: /سباحة للمبتدئين/ }).first()).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.goto(`/courses/${demoId(1001)}`);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("سباحة للمبتدئين");
    // Visitors are invited to sign in before asking; the link returns here.
    await expect(page.getByRole("link", { name: "سجّل الدخول لتسأل المدرّب" })).toHaveAttribute(
      "href",
      `/login?next=${encodeURIComponent(`/courses/${demoId(1001)}`)}`,
    );
    await expectNoHorizontalOverflow(page);

    await page
      .getByRole("link", { name: /الصفحة|مركز الموج/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/instructors\//);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    expectNoErrors(errors, testInfo);
  });

  test("hides unlisted courses and answers unknown pages with 404", async ({ page }) => {
    // 1031 is pending approval in the demo data.
    expect((await page.goto(`/courses/${demoId(1031)}`))?.status()).toBe(404);
    expect((await page.goto("/no-such-page"))?.status()).toBe(404);
    await expect(page.getByRole("link", { name: /الرئيسية|العودة/ }).first()).toBeVisible();
  });

  test("sends the security headers", async ({ page }) => {
    const response = await page.goto("/");
    const headers = response!.headers();
    const csp = headers["content-security-policy"] ?? "";
    expect(csp).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("unsafe-eval");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["strict-transport-security"]).toContain("max-age=");
    expect(headers["x-powered-by"]).toBeUndefined();

    // A fresh nonce for every request.
    const again = (await page.goto("/"))!.headers()["content-security-policy"];
    expect(again).not.toBe(csp);
  });
});
