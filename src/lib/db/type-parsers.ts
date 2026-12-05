/**
 * Shared value conversion for both drivers, so repositories receive the same
 * JavaScript types whichever database is behind them.
 */
export const PG_TYPE = {
  int8: 20,
  numeric: 1700,
  date: 1082,
  timestamp: 1114,
  timestamptz: 1184,
} as const;

/** Text-format parsers keyed by PostgreSQL type OID. */
export const typeParsers: Record<number, (value: string) => unknown> = {
  // Counts: safe as numbers at this platform's scale.
  [PG_TYPE.int8]: (value) => Number(value),
  // Ratings and other numerics (money is stored as integer agorot, not numeric).
  [PG_TYPE.numeric]: (value) => Number.parseFloat(value),
  // Calendar dates stay ISO strings ("2026-12-05") to avoid timezone drift.
  [PG_TYPE.date]: (value) => value,
  [PG_TYPE.timestamp]: (value) => value,
  [PG_TYPE.timestamptz]: (value) => new Date(value).toISOString(),
};
