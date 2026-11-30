import type { Instrument } from '../domain/instrument';
import type { InstrumentSearchCriteria } from '../domain/instrument-search-criteria';

export interface InstrumentSearchPage {
  items: Instrument[];
  /** Matches before pagination. */
  total: number;
}

/**
 * Port: read access to `instruments`. Every implementation (TypeORM, in-memory fake)
 * must honor the same search contract (BR-12):
 * - never returns `MONEDA` instruments;
 * - `q` matches ticker OR name, `ticker` and `name` must also match (AND);
 * - matching is a case-insensitive "contains" where `%`, `_` and `\` are literal;
 * - order: ticker equal to a `criteria.exactTickerCandidates()` first, then ticker ASC, then id ASC;
 * - `offset`/`limit` applied after ordering; `total` counts every match.
 */
export interface InstrumentRepository {
  search(criteria: InstrumentSearchCriteria): Promise<InstrumentSearchPage>;
  findById(id: number): Promise<Instrument | null>;
  /** Any type, including MONEDA; unknown ids are simply absent. */
  findByIds(ids: readonly number[]): Promise<Instrument[]>;
  /** The currency instrument used by CASH_IN / CASH_OUT (ARS, type MONEDA). */
  findCashInstrument(): Promise<Instrument | null>;
}

export const INSTRUMENT_REPOSITORY = Symbol('INSTRUMENT_REPOSITORY');
