import "server-only";

/** Server-only API of the payments feature. */
export {
  beginOnlinePayment,
  completeSimulatedCheckout,
  executeRefund,
  getSimulatedCheckout,
  mapPaymentError,
  processPaymentNotification,
} from "./services/payments.service";
export { getMyFinance, type InstructorFinance } from "./services/finance.service";
export {
  SIGNATURE_HEADER,
  createSimulatedProvider,
  isOnlinePaymentAvailable,
  isSimulatedPayments,
  type OnlinePaymentMethod,
} from "./providers";
export type {
  CheckoutView,
  LedgerEntryView,
  LedgerTotals,
  PaymentOutcome,
} from "./repositories/payments.repository";
export * as paymentsRepository from "./repositories/payments.repository";
