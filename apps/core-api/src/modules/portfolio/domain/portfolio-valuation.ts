import { Decimal } from 'decimal.js';
import type { Holding, Ledger } from '../../../shared/domain/ledger/ledger';

const HUNDRED = new Decimal(100);

/** What a position needs from an instrument; `Instrument` satisfies it structurally. */
export interface PositionInstrument {
  readonly id: number;
  readonly ticker: string;
  readonly name: string;
}

/** What a position needs from the latest market day; `MarketPrice` satisfies it structurally. */
export interface PositionPrice {
  readonly close: Decimal;
  dailyReturnPct(): Decimal | null;
}

export interface Position {
  readonly instrumentId: number;
  readonly ticker: string;
  readonly name: string;
  readonly quantity: number;
  readonly averageCost: Decimal;
  /** null without market data (A-25). */
  readonly lastPrice: Decimal | null;
  readonly marketValue: Decimal | null;
  readonly totalReturnPct: Decimal | null;
  readonly dailyReturnPct: Decimal | null;
}

export type ExclusionReason = 'NEGATIVE_QUANTITY' | 'UNKNOWN_INSTRUMENT';

/** A holding left out of the listing and of the total; the caller logs a warning (A-03). */
export interface ExcludedHolding {
  readonly instrumentId: number;
  readonly quantity: number;
  readonly reason: ExclusionReason;
}

export interface PortfolioValuation {
  /** Net cash + Σ marketValue of the positions with a price (BR-06). */
  readonly totalAccountValue: Decimal;
  readonly netCash: Decimal;
  readonly availableCash: Decimal;
  readonly reservedCash: Decimal;
  /** quantity > 0, sorted by ticker (A-26). */
  readonly positions: readonly Position[];
  readonly excluded: readonly ExcludedHolding[];
}

/** Instruments whose price the valuation needs: only open positions (quantity > 0). */
export const openInstrumentIds = (ledger: Ledger): number[] =>
  ledger
    .holdings()
    .filter((holding) => holding.quantity > 0)
    .map((holding) => holding.instrumentId);

/** `(close − avg) / avg · 100` (BR-05); null when there is no cost to compare with. */
const totalReturnPct = (close: Decimal, averageCost: Decimal): Decimal | null =>
  averageCost.isZero() ? null : close.minus(averageCost).div(averageCost).times(HUNDRED);

const toPosition = (
  holding: Holding,
  instrument: PositionInstrument,
  price: PositionPrice | undefined,
): Position => ({
  instrumentId: holding.instrumentId,
  ticker: instrument.ticker,
  name: instrument.name,
  quantity: holding.quantity,
  averageCost: holding.averageCost,
  lastPrice: price?.close ?? null,
  marketValue: price ? price.close.times(holding.quantity) : null,
  totalReturnPct: price ? totalReturnPct(price.close, holding.averageCost) : null,
  dailyReturnPct: price ? price.dailyReturnPct() : null,
});

/**
 * Pure valuation of a user's account (BR-02..BR-06, RFC §6.1). Exact values; rounding
 * to 2 decimals happens only when presenting.
 * - Holdings with quantity ≤ 0 are excluded from the list and the total (A-03): 0 is a
 *   closed position (silent), < 0 is inconsistent seed data (H-06) reported in `excluded`;
 *   the cash of those orders stays in net cash.
 * - A position without market data is listed with null price fields and does not add
 *   to the total (A-25).
 */
export function valuePortfolio(
  ledger: Ledger,
  instruments: ReadonlyMap<number, PositionInstrument>,
  prices: ReadonlyMap<number, PositionPrice>,
): PortfolioValuation {
  const positions: Position[] = [];
  const excluded: ExcludedHolding[] = [];

  for (const holding of ledger.holdings()) {
    const { instrumentId, quantity } = holding;
    if (quantity <= 0) {
      // A fully sold position (0) is simply closed; only negatives are anomalies.
      if (quantity < 0) excluded.push({ instrumentId, quantity, reason: 'NEGATIVE_QUANTITY' });
      continue;
    }
    const instrument = instruments.get(instrumentId);
    if (instrument === undefined) {
      excluded.push({ instrumentId, quantity, reason: 'UNKNOWN_INSTRUMENT' });
      continue;
    }
    positions.push(toPosition(holding, instrument, prices.get(instrumentId)));
  }

  positions.sort(
    (a, b) =>
      (a.ticker < b.ticker ? -1 : a.ticker > b.ticker ? 1 : 0) || a.instrumentId - b.instrumentId,
  );

  const totalAccountValue = positions.reduce(
    (total, position) => (position.marketValue ? total.plus(position.marketValue) : total),
    ledger.netCash,
  );

  return {
    totalAccountValue,
    netCash: ledger.netCash,
    availableCash: ledger.availableCash,
    reservedCash: ledger.reservedCash,
    positions,
    excluded,
  };
}
