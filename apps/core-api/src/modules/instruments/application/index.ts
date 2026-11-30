/**
 * Public API of the instruments module for other modules (architecture.md:
 * "entre módulos solo vía application"). Orders and portfolio import from here only.
 */
export { INSTRUMENT_REPOSITORY, type InstrumentRepository } from './instrument.repository';
export { MARKET_PRICE_READER, type MarketPriceReader } from './market-price.reader';
export { isCashInstrument, type Instrument } from '../domain/instrument';
export type { MarketPrice } from '../domain/market-price';
