/**
 * Money helpers.
 *
 * All amounts are integers in agorot (1 ₪ = 100 agorot). Never use floating
 * point shekels for calculations; convert only at the presentation boundary.
 * Percentages are expressed in basis points (1 bps = 0.01%; 1000 bps = 10%).
 */

export type Agorot = number;
export type BasisPoints = number;

export const AGOROT_PER_SHEKEL = 100;
export const BASIS_POINTS_PER_WHOLE = 10_000;

function assertSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${label} must be a safe integer, received ${value}`);
  }
}

/** Converts a shekel amount (may have up to 2 decimals) to agorot. */
export function shekelsToAgorot(shekels: number): Agorot {
  if (!Number.isFinite(shekels)) throw new RangeError(`Invalid shekel amount: ${shekels}`);
  return Math.round(shekels * AGOROT_PER_SHEKEL);
}

/** Converts agorot to shekels for display or form inputs. */
export function agorotToShekels(agorot: Agorot): number {
  assertSafeInteger(agorot, "agorot");
  return agorot / AGOROT_PER_SHEKEL;
}

/**
 * Applies a basis-point rate to an amount, rounding half away from zero to the
 * nearest agora. Mirrors PostgreSQL `round(amount::numeric * bps / 10000)` used
 * by the database CHECK constraints, so server and database always agree.
 *
 * @example applyBasisPoints(50_000, 1_000) // ₪500 × 10% = 5_000 agorot (₪50)
 */
export function applyBasisPoints(amount: Agorot, rate: BasisPoints): Agorot {
  assertSafeInteger(amount, "amount");
  assertSafeInteger(rate, "rate");
  if (rate < 0 || rate > BASIS_POINTS_PER_WHOLE) {
    throw new RangeError(`Rate must be between 0 and ${BASIS_POINTS_PER_WHOLE} bps, received ${rate}`);
  }
  const raw = (Math.abs(amount) * rate) / BASIS_POINTS_PER_WHOLE;
  return Math.sign(amount) * Math.round(raw);
}

/** Converts basis points to a percentage number (1000 → 10). */
export function basisPointsToPercent(rate: BasisPoints): number {
  return rate / 100;
}
