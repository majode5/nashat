import "server-only";
import type { DbExecutor } from "@/lib/db";

/**
 * Payment transactions, refunds and the instructor ledger. Writes go through
 * the database functions of migration 20261209000100; functions marked
 * SYSTEM must run in the system scope (they are not granted to API roles).
 */

export interface StartedPayment {
  paymentId: string;
  amountAgorot: number;
  kind: "full" | "deposit" | "balance";
}

/** As the parent: opens a payment attempt for their unpaid online booking. */
export async function startOnlinePayment(
  tx: DbExecutor,
  bookingId: string,
  method: "card" | "bit",
  provider: string,
): Promise<StartedPayment> {
  const [row] = await tx.query<{ payment_id: string; amount_agorot: number; kind: StartedPayment["kind"] }>(
    "select payment_id, amount_agorot, kind from public.start_online_payment($1, $2, $3)",
    [bookingId, method, provider],
  );
  return { paymentId: row!.payment_id, amountAgorot: row!.amount_agorot, kind: row!.kind };
}

export async function attachReference(tx: DbExecutor, paymentId: string, reference: string): Promise<void> {
  await tx.query("select public.attach_payment_reference($1, $2)", [paymentId, reference]);
}

export interface CheckoutView {
  paymentId: string;
  bookingId: string;
  status: "pending" | "succeeded" | "failed" | "canceled";
  method: "card" | "bit" | "cash";
  provider: string;
  providerReference: string | null;
  amountAgorot: number;
  kind: StartedPayment["kind"];
  courseTitle: string;
  childName: string;
  instructorName: string;
  bookingCreatedAt: string;
}

/** As the parent (RLS): a payment of one of their bookings. */
export async function findCheckout(tx: DbExecutor, paymentId: string): Promise<CheckoutView | null> {
  const [row] = await tx.query<{
    id: string;
    booking_id: string;
    status: CheckoutView["status"];
    method: CheckoutView["method"];
    provider: string;
    provider_reference: string | null;
    amount_agorot: number;
    kind: CheckoutView["kind"];
    title: string;
    first_name: string;
    display_name: string;
    created_at: string;
  }>(
    `select p.id, p.booking_id, p.status, p.method, p.provider, p.provider_reference, p.amount_agorot, p.kind,
            c.title, ch.first_name, ip.display_name, b.created_at
       from public.payments p
       join public.bookings b on b.id = p.booking_id
       join public.courses c on c.id = b.course_id
       join public.children ch on ch.id = b.child_id
       join public.instructor_profiles ip on ip.user_id = b.instructor_id
      where p.id = $1 and b.parent_id = auth.uid()`,
    [paymentId],
  );
  if (!row) return null;
  return {
    paymentId: row.id,
    bookingId: row.booking_id,
    status: row.status,
    method: row.method,
    provider: row.provider,
    providerReference: row.provider_reference,
    amountAgorot: row.amount_agorot,
    kind: row.kind,
    courseTitle: row.title,
    childName: row.first_name,
    instructorName: row.display_name,
    bookingCreatedAt: row.created_at,
  };
}

export type PaymentOutcome = "confirmed" | "failed" | "refund_required" | "already_processed";

/** SYSTEM: records a verified provider notification. */
export async function applyPaymentResult(
  tx: DbExecutor,
  provider: string,
  reference: string,
  succeeded: boolean,
  failureReason: string | null,
): Promise<{ paymentId: string; bookingId: string; outcome: PaymentOutcome }> {
  const [row] = await tx.query<{
    result: { payment_id: string; booking_id: string; outcome: PaymentOutcome };
  }>("select public.apply_payment_result($1, $2, $3, $4) as result", [
    provider,
    reference,
    succeeded,
    failureReason,
  ]);
  const result = row!.result;
  return { paymentId: result.payment_id, bookingId: result.booking_id, outcome: result.outcome };
}

/** SYSTEM: opens a full refund for a payment that is no longer needed. */
export async function openSystemRefund(tx: DbExecutor, paymentId: string): Promise<string | null> {
  const [row] = await tx.query<{ id: string | null }>("select public.open_system_refund($1) as id", [
    paymentId,
  ]);
  return row?.id ?? null;
}

export interface RefundToExecute {
  refundId: string;
  amountAgorot: number;
  provider: string;
  paymentReference: string | null;
}

/** SYSTEM: a refund waiting for the provider. */
export async function findProcessingRefund(
  tx: DbExecutor,
  refundId: string,
): Promise<RefundToExecute | null> {
  const [row] = await tx.query<{
    id: string;
    amount_agorot: number;
    provider: string;
    provider_reference: string | null;
  }>(
    `select r.id, r.amount_agorot, p.provider, p.provider_reference
       from public.refunds r join public.payments p on p.id = r.payment_id
      where r.id = $1 and r.status = 'processing'`,
    [refundId],
  );
  return row
    ? {
        refundId: row.id,
        amountAgorot: row.amount_agorot,
        provider: row.provider,
        paymentReference: row.provider_reference,
      }
    : null;
}

/** SYSTEM: records the provider's verdict on a refund. */
export async function completeRefund(
  tx: DbExecutor,
  refundId: string,
  result: { succeeded: true; reference: string } | { succeeded: false; failureReason: string },
): Promise<void> {
  await tx.query("select public.complete_refund($1, $2, $3, $4)", [
    refundId,
    result.succeeded,
    result.succeeded ? result.reference : null,
    result.succeeded ? null : result.failureReason,
  ]);
}

// --- Instructor finance (RLS: own ledger and payments) ----------------------

export interface LedgerTotals {
  onlinePayments: number;
  commissions: number;
  commissionReversals: number;
  refunds: number;
  payouts: number;
  adjustments: number;
  balance: number;
}

export async function ledgerTotals(tx: DbExecutor, instructorId: string): Promise<LedgerTotals> {
  const [row] = await tx.query<Record<string, number>>(
    `select
       coalesce(sum(amount_agorot) filter (where entry_type = 'online_payment'), 0)::int as online_payments,
       coalesce(sum(amount_agorot) filter (where entry_type = 'commission'), 0)::int as commissions,
       coalesce(sum(amount_agorot) filter (where entry_type = 'commission_reversal'), 0)::int as commission_reversals,
       coalesce(sum(amount_agorot) filter (where entry_type = 'refund'), 0)::int as refunds,
       coalesce(sum(amount_agorot) filter (where entry_type = 'settlement_payout'), 0)::int as payouts,
       coalesce(sum(amount_agorot) filter (where entry_type = 'adjustment'), 0)::int as adjustments,
       coalesce(sum(amount_agorot), 0)::int as balance
     from public.financial_ledger_entries where instructor_id = $1`,
    [instructorId],
  );
  return {
    onlinePayments: row?.online_payments ?? 0,
    commissions: row?.commissions ?? 0,
    commissionReversals: row?.commission_reversals ?? 0,
    refunds: row?.refunds ?? 0,
    payouts: row?.payouts ?? 0,
    adjustments: row?.adjustments ?? 0,
    balance: row?.balance ?? 0,
  };
}

/** Money the instructor received in person (cash payments and balances). */
export async function cashCollected(tx: DbExecutor, instructorId: string): Promise<number> {
  const [row] = await tx.query<{ total: number }>(
    `select coalesce(sum(p.amount_agorot), 0)::int as total
       from public.payments p join public.bookings b on b.id = p.booking_id
      where b.instructor_id = $1 and p.provider = 'cash' and p.status = 'succeeded'`,
    [instructorId],
  );
  return row?.total ?? 0;
}

export interface LedgerEntryView {
  id: number;
  type:
    "online_payment" | "commission" | "commission_reversal" | "refund" | "settlement_payout" | "adjustment";
  amountAgorot: number;
  createdAt: string;
  courseTitle: string | null;
  childName: string | null;
}

export async function recentLedgerEntries(
  tx: DbExecutor,
  instructorId: string,
  limit: number,
): Promise<LedgerEntryView[]> {
  const rows = await tx.query<{
    id: number;
    entry_type: LedgerEntryView["type"];
    amount_agorot: number;
    created_at: string;
    title: string | null;
    first_name: string | null;
  }>(
    `select l.id, l.entry_type, l.amount_agorot, l.created_at, c.title, ch.first_name
       from public.financial_ledger_entries l
       left join public.bookings b on b.id = l.booking_id
       left join public.courses c on c.id = b.course_id
       left join public.children ch on ch.id = b.child_id
      where l.instructor_id = $1
      order by l.created_at desc, l.id desc
      limit $2`,
    [instructorId, limit],
  );
  return rows.map((row) => ({
    id: Number(row.id),
    type: row.entry_type,
    amountAgorot: row.amount_agorot,
    createdAt: new Date(row.created_at).toISOString(),
    courseTitle: row.title,
    childName: row.first_name,
  }));
}
