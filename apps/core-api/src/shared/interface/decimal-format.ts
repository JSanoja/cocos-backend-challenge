import { Decimal } from 'decimal.js';

/**
 * Presentation rounding (A-12, coding-standards.md): amounts and percentages leave
 * core-api as strings with exactly 2 decimals, ROUND_HALF_UP. Never used for math.
 */
export const toFixed2 = (value: Decimal): string => value.toFixed(2, Decimal.ROUND_HALF_UP);

export const toFixed2OrNull = (value: Decimal | null): string | null =>
  value === null ? null : toFixed2(value);
