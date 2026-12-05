/**
 * Payment provider contract (ADR-6). Bookings and the ledger only talk to this
 * interface, so a real provider (cards, Bit) can replace the simulated one
 * without touching booking code.
 *
 * Rules every adapter follows:
 * - Card details are entered on the PROVIDER's page, never in our forms; we
 *   store only the provider's opaque reference.
 * - A payment's outcome is accepted only from a signed provider notification
 *   (`verifyNotification`), never from the browser's return redirect.
 */
export type OnlinePaymentMethod = "card" | "bit";

export interface CheckoutRequest {
  /** Our payment id (also the idempotency key for the provider). */
  paymentId: string;
  amountAgorot: number;
  method: OnlinePaymentMethod;
  /** Shown on the provider's page. */
  description: string;
  /** Where the provider sends the payer afterwards (absolute path on this site). */
  returnPath: string;
}

export interface CheckoutSession {
  providerReference: string;
  /** Where to send the payer (the provider's hosted payment page). */
  redirectUrl: string;
}

export type PaymentNotification =
  | { type: "payment.succeeded"; reference: string }
  | { type: "payment.failed"; reference: string; failureReason: string };

export interface RefundRequest {
  refundId: string;
  /** The provider reference of the original payment. */
  paymentReference: string;
  amountAgorot: number;
}

export type RefundResult =
  { status: "succeeded"; providerReference: string } | { status: "failed"; failureReason: string };

export interface PaymentProvider {
  /** Stored in payments.provider (lowercase key). */
  readonly key: string;
  readonly methods: readonly OnlinePaymentMethod[];
  createCheckout(request: CheckoutRequest): Promise<CheckoutSession>;
  /** Verifies the signature of a notification and parses it. Throws when invalid. */
  verifyNotification(rawBody: string, signature: string | null): PaymentNotification;
  refund(request: RefundRequest): Promise<RefundResult>;
}
