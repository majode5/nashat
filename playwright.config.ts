import { defineConfig, devices } from "@playwright/test";
import { E2E_SERVER_ENV } from "./tests/e2e/env";

/**
 * End-to-end tests (`npm run test:e2e`). They run against a production build
 * served with the embedded database and its demo data, so no external
 * service is needed. A fresh server starts for every run (the tests change
 * data, e.g. approve the demo's pending course); set E2E_BASE_URL to test an
 * already running deployment instead (only one with demo data and the local
 * sign-in provider).
 */
const PORT = 3200;
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  // Tests share one database; serial runs keep them predictable.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    locale: "ar",
    timezoneId: "Asia/Jerusalem",
    trace: "off",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "mobile",
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, hasTouch: true },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npm run build && npx next start -p ${PORT}`,
        url: `${baseURL}/api/health`,
        timeout: 300_000,
        reuseExistingServer: false,
        env: { ...E2E_SERVER_ENV },
      },
});
