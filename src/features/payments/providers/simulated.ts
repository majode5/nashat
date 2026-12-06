import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { PaymentNotification, PaymentProvider } from "./types";

/**
 * Simulated payment provider for development, tests and demos. It takes no
 * money and never sees card details: its "hosted page" is
 * /checkout/simulated/[paymentId], where the payer chooses the outcome.
 * Outcomes travel as HMAC-signed notifications, exactly like a real
 * provider's webhook, so the same verification and booking code runs.
 */
export const SIMULATED_PROVIDER_KEY = "simulated";
export const SIGNATURE_HEADER = "x-nashat-signature";

const notificationSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("payment.succeeded"), reference: z.string().min(1).max(200) }),
  z.object({
    type: z.literal("payment.failed"),
    reference: z.string().min(1).max(200),
    failureReason: z.string().min(1).max(200),
  }),
]);

const globalSecret = globalThis as typeof globalThis & { __nashatSimulatedPaymentSecret?: string };

function sign(secret: string, body: string): string {
  return createHmac("sha256", secret).update(body).digest("hex");
}

export function createSimulatedProvider(configuredSecret?: string, options: { failRefunds?: boolean } = {}) {
  // Without a configured secret (development) a random one per server process
  // is enough: notifications are produced and verified by the same process.
  const secret =
    configuredSecret ?? (globalSecret.__nashatSimulatedPaymentSecret ??= randomBytes(32).toString("hex"));

  const provider: PaymentProvider & {
    /** Produces the signed notification the simulated page sends for an outcome. */
    simulateNotification(
      reference: string,
      outcome: "success" | "failure",
    ): { body: string; signature: string };
  } = {
    key: SIMULATED_PROVIDER_KEY,
    methods: ["card", "bit"],

    async createCheckout(request) {
      return {
        providerReference: `sim_${request.paymentId}`,
        redirectUrl: `/checkout/simulated/${request.paymentId}`,
      };
    },

    verifyNotification(rawBody, signature) {
      const expected = Buffer.from(sign(secret, rawBody), "hex");
      const given = Buffer.from(signature ?? "", "hex");
      if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
        throw new Error("Invalid payment notification signature");
      }
      return notificationSchema.parse(JSON.parse(rawBody)) as PaymentNotification;
    },

    async refund(request) {
      // Opt-in (SIMULATED_REFUNDS_FAIL) to exercise the failed-refund handling.
      if (options.failRefunds) return { status: "failed", failureReason: "simulated_refund_failure" };
      return { status: "succeeded", providerReference: `sim_refund_${request.refundId}` };
    },

    simulateNotification(reference, outcome) {
      const notification: PaymentNotification =
        outcome === "success"
          ? { type: "payment.succeeded", reference }
          : { type: "payment.failed", reference, failureReason: "card_declined" };
      const body = JSON.stringify(notification);
      return { body, signature: sign(secret, body) };
    },
  };
  return provider;
}

export type SimulatedProvider = ReturnType<typeof createSimulatedProvider>;
