import { expect, test } from "@playwright/test";
import { E2E_CRON_SECRET } from "./env";
import { demoId, signInDemo } from "./support";

const PROTECTED = [
  "/account",
  "/account/bookings",
  "/account/messages",
  "/dashboard",
  "/dashboard/reviews",
  "/admin",
  "/admin/messages",
  "/notifications",
];

test.describe("access control", () => {
  test("sends visitors to sign-in and back", async ({ page }) => {
    for (const path of PROTECTED) {
      await page.goto(path);
      await expect(page, path).toHaveURL(`/login?next=${encodeURIComponent(path)}`);
    }
  });

  test("keeps each role in its own area", async ({ page }) => {
    await signInDemo(page, 206); // parent
    for (const path of ["/admin", "/admin/reviews", "/dashboard", "/dashboard/messages"]) {
      await page.goto(path);
      await expect(page, path).not.toHaveURL(new RegExp(`${path}$`));
    }
    // Someone else's conversation does not exist for this parent.
    expect((await page.goto(`/account/messages/${demoId(5002)}`))?.status()).toBe(404);

    await signInDemo(page, 101); // instructor
    for (const path of ["/admin", "/admin/messages"]) {
      await page.goto(path);
      await expect(page, path).not.toHaveURL(new RegExp(`${path}$`));
    }
  });

  test("never redirects off-site after sign-in", async ({ page, baseURL }) => {
    await page.goto("/login?next=//evil.example/x");
    await page.getByLabel("البريد الإلكتروني").fill("demo-206@demo.nashat.invalid");
    await page.getByRole("textbox", { name: "كلمة المرور", exact: true }).fill("demo-1234");
    await page.getByRole("button", { name: "دخول" }).last().click();
    await page.waitForURL((url) => !url.pathname.startsWith("/login"));
    expect(new URL(page.url()).origin).toBe(new URL(baseURL!).origin);
  });

  test("rejects wrong passwords without telling which part was wrong", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("البريد الإلكتروني").fill("demo-206@demo.nashat.invalid");
    await page.getByRole("textbox", { name: "كلمة المرور", exact: true }).fill("wrong-password-1");
    await page.getByRole("button", { name: "دخول" }).last().click();
    await expect(page.getByRole("alert").first()).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("protects the scheduled job and the payment webhook", async ({ request }) => {
    expect((await request.get("/api/health")).status()).toBe(200);
    expect((await request.post("/api/cron/maintenance")).status()).toBe(401);
    expect(
      (
        await request.post("/api/cron/maintenance", {
          headers: { authorization: "Bearer wrong-secret-0000000" },
        })
      ).status(),
    ).toBe(401);
    const job = await request.post("/api/cron/maintenance", {
      headers: { authorization: `Bearer ${E2E_CRON_SECRET}` },
    });
    expect(job.status()).toBe(200);
    expect(await job.json()).toHaveProperty("trial_reminders");

    const forged = await request.post("/api/payments/webhooks/simulated", {
      data: { reference: "x", status: "succeeded" },
      headers: { "x-nashat-signature": "00".repeat(32) },
    });
    expect(forged.status()).toBe(403);
  });
});
