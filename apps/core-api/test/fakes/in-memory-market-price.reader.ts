import type { MarketPriceReader } from '../../src/modules/instruments/application/market-price.reader';
import type { MarketPrice } from '../../src/modules/instruments/domain/market-price';

/** Holds several days per instrument and returns the latest one, like the SQL `DISTINCT ON`. */
export class InMemoryMarketPriceReader implements MarketPriceReader {
  /** Every `getLatest` call, to assert there is no N+1. */
  readonly calls: number[][] = [];

  constructor(private readonly prices: MarketPrice[] = []) {}

  getLatest(instrumentIds: readonly number[]): Promise<Map<number, MarketPrice>> {
    this.calls.push([...instrumentIds]);
    const latest = new Map<number, MarketPrice>();
    for (const price of this.prices) {
      if (!instrumentIds.includes(price.instrumentId)) continue;
      const current = latest.get(price.instrumentId);
      if (current === undefined || price.date >= current.date) {
        latest.set(price.instrumentId, price);
      }
    }
    return Promise.resolve(latest);
  }
}
