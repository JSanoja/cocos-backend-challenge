import type { MarketPrice } from '../domain/market-price';

/**
 * Port: latest market price per instrument (A-04), shared with orders and portfolio.
 * "Latest" = the `marketdata` row with the max `date` (ties: highest id) whose `close` is not null.
 * Instruments without market data are simply absent from the map.
 */
export interface MarketPriceReader {
  getLatest(instrumentIds: readonly number[]): Promise<Map<number, MarketPrice>>;
}

export const MARKET_PRICE_READER = Symbol('MARKET_PRICE_READER');
