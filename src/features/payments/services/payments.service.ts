import "server-only";
import { requireUser } from "@/features/authentication/server";
import { getMessages } from "@/i18n";
import { withScope } from "@/lib/db";
import { AppError } from "@/lib/errors";
import {
  SIMULATED_PROVIDER_KEY,
  getPaymentProvider,
  getProviderByKey,
  getSimulatedProvider,
  type OnlinePaymentMethod,
} from "../providers";
import * as repository from "../repositories/payments.repository";
import type { CheckoutView, PaymentOutcome } from "../repositories/payments.repository";

/**
 * Online payment use cases. The browser never reports a payment's result:
 * outcomes come only from verified provider notifications
 * (processPaymentNotification), which run in the trusted system scope.
 */
const t = getMessages().payments;

export function mapPaymentError(error: unknown): AppError | null {
  const { code, message = "" } = (error ?? {}) as { code?: string; message?: string };
  if (code === "P0002") {
    return new AppError("NOT_FOUND", message, { userMessage: t.errors.notFound, cause: error });
  }
  if (code !== "P0001") return null;
  const messages: Record<string, string> = {
    payment_hold_expired: t.errors.holdExpired,
    payment_not_needed: t.errors.notNeeded,
    payment_option_unavailable: t.errors.unavailable,
  };
  return messages[message]
    ? new AppError("BUSINESS_RULE_VIOLATION", message, { userMessage: messages[message], cause: error })
    : null;
}

async function withPaymentErrors<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    throw mapPaymentError(error) ?? error;
  }
}

/**
 * Opens a payment for the parent's booking with the configured provider and
 * returns where to send the parent (the provider's payment page).
 */
export async function beginOnlinePayment(bookingId: string, method: OnlinePaymentMethod): Promise<string> {
  const user = await requireUser({ roles: ["parent"], next: `/account/bookings/${bookingId}` });
  const provider = getPaymentProvider();
  if (!provider.methods.includes(method)) {
    throw new AppError("VALIDATION_FAILED", "Unsupported method", { userMessage: t.errors.unavailable });
  }
  const scope = { kind: "user", userId: user.id } as const;
  return withPaymentErrors(async () => {
    const started = await withScope(scope, (tx) =>
      repository.startOnlinePayment(tx, bookingId, method, provider.key),
    );
    const checkout = await withScope(scope, (tx) => repository.findCheckout(tx, started.paymentId));
    const session = await provider.createCheckout({
      paymentId: started.paymentId,
      amountAgorot: started.amountAgorot,
      method,
      description: checkout?.courseTitle ?? "",
      returnPath: `/account/bookings/${bookingId}`,
    });
    await withScope(scope, (tx) =>
      repository.attachReference(tx, started.paymentId, session.providerReference),
    );
    return session.redirectUrl;
  });
}

/**
 * Verifies and applies a provider notification (webhook). Idempotent: a
 * repeated notification changes nothing. A payment that is no longer needed
 * (seat hold expired, booking canceled, paid twice) is refunded at once.
 */
export async function processPaymentNotification(
  providerKey: string,
  rawBody: string,
  signature: string | null,
): Promise<{ bookingId: string; outcome: PaymentOutcome }> {
  const provider = getProviderByKey(providerKey);
  if (!provider) throw new AppError("NOT_FOUND", `Unknown payment provider ${providerKey}`);
  let notification;
  try {
    notification = provider.verifyNotification(rawBody, signature);
  } catch (error) {
    throw new AppError("FORBIDDEN", "Invalid payment notification", { cause: error });
  }

  const result = await withPaymentErrors(() =>
    withScope({ kind: "system" }, (tx) =>
      repository.applyPaymentResult(
        tx,
        provider.key,
        notification.reference,
        notification.type === "payment.succeeded",
        notification.type === "payment.failed" ? notification.failureReason : null,
      ),
    ),
  );
  if (result.outcome === "refund_required") {
    const refundId = await withScope({ kind: "system" }, (tx) =>
      repository.openSystemRefund(tx, result.paymentId),
    );
    if (refundId) await executeRefund(refundId);
  }
  return { bookingId: result.bookingId, outcome: result.outcome };
}

/**
 * Sends an opened refund to the payment provider and records the result.
 * A failed refund stays visible (status failed) for an administrator.
 */
export async function executeRefund(refundId: string): Promise<"succeeded" | "failed"> {
  const refund = await withScope({ kind: "system" }, (tx) => repository.findProcessingRefund(tx, refundId));
  if (!refund) return "failed";
  const provider = getProviderByKey(refund.provider);
  const result =
    provider && refund.paymentReference
      ? await provider
          .refund({ refundId, paymentReference: refund.paymentReference, amountAgorot: refund.amountAgorot })
          .catch((error: unknown) => {
            console.error(error);
            return { status: "failed", failureReason: "provider_error" } as const;
          })
      : ({ status: "failed", failureReason: "provider_unavailable" } as const);

  await withScope({ kind: "system" }, (tx) =>
    repository.completeRefund(
      tx,
      refundId,
      result.status === "succeeded"
        ? { succeeded: true, reference: result.providerReference }
        : { succeeded: false, failureReason: result.failureReason },
    ),
  );
  return result.status;
}

// --- Simulated provider's payment page ---------------------------------------

/** The parent's pending simulated payment, for /checkout/simulated/[paymentId]. */
export async function getSimulatedCheckout(paymentId: string): Promise<CheckoutView | null> {
  const user = await requireUser({ roles: ["parent"], next: `/checkout/simulated/${paymentId}` });
  if (!/^[0-9a-f-]{36}$/i.test(paymentId)) return null;
  const checkout = await withScope({ kind: "user", userId: user.id }, (tx) =>
    repository.findCheckout(tx, paymentId),
  );
  return checkout && checkout.provider === SIMULATED_PROVIDER_KEY ? checkout : null;
}

/**
 * The payer's choice on the simulated page. It is turned into a SIGNED
 * notification and processed exactly like a real provider's webhook.
 */
export async function completeSimulatedCheckout(
  paymentId: string,
  outcome: "success" | "failure",
): Promise<{ bookingId: string; outcome: PaymentOutcome }> {
  const checkout = await getSimulatedCheckout(paymentId);
  if (!checkout || !checkout.providerReference) {
    throw new AppError("NOT_FOUND", "Payment not found", { userMessage: t.errors.notFound });
  }
  if (checkout.status !== "pending") {
    return { bookingId: checkout.bookingId, outcome: "already_processed" };
  }
  const { body, signature } = getSimulatedProvider().simulateNotification(
    checkout.providerReference,
    outcome,
  );
  return processPaymentNotification(SIMULATED_PROVIDER_KEY, body, signature);
}
