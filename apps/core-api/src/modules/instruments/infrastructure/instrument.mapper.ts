import { isInstrumentType, type Instrument } from '../domain/instrument';
import { MarketPrice } from '../domain/market-price';
import type { InstrumentOrmEntity } from './instrument.orm-entity';
import type { MarketDataOrmEntity } from './market-data.orm-entity';

/**
 * ORM → domain. The database has no CHECK constraints (ADR-008), so values are
 * narrowed here; an unknown value is corrupt data and fails loudly (→ INTERNAL_ERROR).
 */
export function toInstrument(row: InstrumentOrmEntity): Instrument {
  if (!isInstrumentType(row.type)) {
    throw new Error(`instruments.id=${row.id} has an unknown type`);
  }
  return { id: row.id, ticker: row.ticker ?? '', name: row.name ?? '', type: row.type };
}

export function toMarketPrice(row: MarketDataOrmEntity): MarketPrice {
  if (row.instrumentId === null || row.close === null || row.date === null) {
    throw new Error(`marketdata.id=${row.id} has no instrument, close or date`);
  }
  return new MarketPrice(row.instrumentId, row.close, row.previousClose, row.date);
}
