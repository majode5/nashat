import "server-only";
import { getServerEnv } from "@/config/env.server";
import { AppError } from "@/lib/errors";
import { createSimulatedProvider, type SimulatedProvider } from "./simulated";
import type { PaymentProvider } from "./types";

export type * from "./types";
export { SIGNATURE_HEADER, SIMULATED_PROVIDER_KEY, createSimulatedProvider } from "./simulated";

/**
 * Whether online payment can be offered. The simulated provider takes no real
 * money, so production refuses it unless ALLOW_SIMULATED_PAYMENTS is set
 * (previews/demos) — then only cash bookings are offered.
 */
export function isOnlinePaymentAvailable(): boolean {
  const env = getServerEnv();
  if (env.PAYMENT_PROVIDER === "simulated") {
    if (env.NODE_ENV !== "production") return true;
    return env.ALLOW_SIMULATED_PAYMENTS === true && Boolean(env.PAYMENT_WEBHOOK_SECRET);
  }
  return false;
}

export function isSimulatedPayments(): boolean {
  return getServerEnv().PAYMENT_PROVIDER === "simulated";
}

/** The configured provider for new payments. */
export function getPaymentProvider(): PaymentProvider {
  if (!isOnlinePaymentAvailable()) {
    throw new AppError("CONFIGURATION_ERROR", "Online payments are not configured");
  }
  return getSimulatedProvider();
}

/** The adapter that handled an existing payment (payments.provider). */
export function getProviderByKey(key: string): PaymentProvider | null {
  return key === "simulated" && isSimulatedPayments() ? getSimulatedProvider() : null;
}

export function getSimulatedProvider(): SimulatedProvider {
  const env = getServerEnv();
  return createSimulatedProvider(env.PAYMENT_WEBHOOK_SECRET, {
    failRefunds: env.SIMULATED_REFUNDS_FAIL === true,
  });
}
