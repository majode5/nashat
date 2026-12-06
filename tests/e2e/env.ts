/**
 * Secrets for the throwaway E2E server only (never used anywhere else). When
 * E2E_BASE_URL points at another deployment, pass its cron secret in
 * E2E_CRON_SECRET.
 */
export const E2E_SERVER_ENV = {
  NODE_ENV: "production",
  ALLOW_EMBEDDED_DATABASE: "true",
  ALLOW_SIMULATED_PAYMENTS: "true",
  AUTH_SECRET: "e2e-only-secret-not-for-production-use-0123456789",
  PAYMENT_WEBHOOK_SECRET: "e2e-only-webhook-secret-not-for-production-0123",
  CRON_SECRET: "e2e-only-cron-secret-0123456789",
} as const;

export const E2E_CRON_SECRET = process.env.E2E_CRON_SECRET ?? E2E_SERVER_ENV.CRON_SECRET;
