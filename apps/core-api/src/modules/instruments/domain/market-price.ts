import { Decimal } from 'decimal.js';

const HUNDRED = new Decimal(100);

/**
 * Latest market day of an instrument (A-04): `close` of the row with the max `date`.
 * Values are exact; rounding happens only when presenting (coding-standards.md).
 */
export class MarketPrice {
  constructor(
    readonly instrumentId: number,
    readonly close: Decimal,
    readonly previousClose: Decimal | null,
    /** Market day, `YYYY-MM-DD`. */
    readonly date: string,
  ) {}

  /** `(close − previousClose) / previousClose · 100` (R-12); null without a usable previous close. */
  dailyReturnPct(): Decimal | null {
    if (this.previousClose === null || this.previousClose.isZero()) {
      return null;
    }
    return this.close.minus(this.previousClose).div(this.previousClose).times(HUNDRED);
  }
}
