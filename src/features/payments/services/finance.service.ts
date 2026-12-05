import "server-only";
import { requireUser } from "@/features/authentication/server";
import { withScope } from "@/lib/db";
import * as repository from "../repositories/payments.repository";
import type { LedgerEntryView, LedgerTotals } from "../repositories/payments.repository";

export interface InstructorFinance {
  totals: LedgerTotals;
  /** Money received in person (not held by the platform). */
  cashCollectedAgorot: number;
  entries: LedgerEntryView[];
}

/**
 * The instructor's money overview, derived from the append-only ledger:
 * positive balance = the platform owes the instructor (online payments minus
 * commissions and refunds); negative = commissions on cash bookings the
 * instructor owes the platform.
 */
export async function getMyFinance(limit = 50): Promise<InstructorFinance> {
  const user = await requireUser({ roles: ["instructor"], next: "/dashboard/finance" });
  return withScope({ kind: "user", userId: user.id }, async (tx) => ({
    totals: await repository.ledgerTotals(tx, user.id),
    cashCollectedAgorot: await repository.cashCollected(tx, user.id),
    entries: await repository.recentLedgerEntries(tx, user.id, limit),
  }));
}
