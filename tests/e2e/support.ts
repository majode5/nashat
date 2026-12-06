import { expect, type Cookie, type Page, type TestInfo } from "@playwright/test";

/** Demo ids follow pg_temp.demo_id(n) in database/seeds/demo. */
export const demoId = (n: number) => `d0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const DEMO_PASSWORD = "demo-1234";
export const ROLES = { admin: 100, instructor: 101, parent: 206 } as const;

/** Collects page errors and console errors (CSP violations included); assert with `expectNoErrors`. */
export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

export function expectNoErrors(errors: string[], testInfo?: TestInfo) {
  if (errors.length && testInfo)
    testInfo.annotations.push({ type: "errors", description: errors.join("\n") });
  expect(errors, "browser console errors").toEqual([]);
}

export async function signIn(page: Page, email: string, password = DEMO_PASSWORD) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("البريد الإلكتروني").fill(email);
  await page.getByRole("textbox", { name: "كلمة المرور", exact: true }).fill(password);
  await page.getByRole("button", { name: "دخول" }).last().click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
}

/**
 * Signs in as a demo account. The session cookies are kept for the whole run
 * (one worker), so each account signs in once — the sign-in rate limit
 * (10 per account per 10 minutes) stays out of the way.
 */
const demoSessions = new Map<number, Cookie[]>();
export async function signInDemo(page: Page, n: number) {
  const saved = demoSessions.get(n);
  if (saved) {
    await page.context().clearCookies();
    await page.context().addCookies(saved);
    return;
  }
  await signIn(page, `demo-${n}@demo.nashat.invalid`);
  demoSessions.set(n, await page.context().cookies());
}

/** The page must not scroll sideways (mobile layouts). */
export async function expectNoHorizontalOverflow(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth, `horizontal overflow on ${page.url()}`).toBeLessThanOrEqual(innerWidth);
}

/** Clicks a command button, then the confirmation button that appears in its form. */
export async function confirmCommand(page: Page, label: string | RegExp, scope = page.locator("body")) {
  await scope.getByRole("button", { name: label }).first().click();
  await scope.getByRole("button", { name: "تأكيد" }).first().click();
}
