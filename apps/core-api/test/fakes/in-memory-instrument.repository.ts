import type {
  InstrumentRepository,
  InstrumentSearchPage,
} from '../../src/modules/instruments/application/instrument.repository';
import type { Instrument } from '../../src/modules/instruments/domain/instrument';
import type { InstrumentSearchCriteria } from '../../src/modules/instruments/domain/instrument-search-criteria';

/** Case-insensitive literal "contains": the in-memory twin of `ILIKE '%<escaped>%'`. */
const contains = (haystack: string, needle: string): boolean =>
  haystack.toLowerCase().includes(needle.toLowerCase());

/** Same search contract as the TypeORM repository (see the InstrumentRepository port). */
export class InMemoryInstrumentRepository implements InstrumentRepository {
  constructor(private readonly instruments: Instrument[] = []) {}

  search(criteria: InstrumentSearchCriteria): Promise<InstrumentSearchPage> {
    const exact = new Set(criteria.exactTickerCandidates());
    const rank = (instrument: Instrument): number =>
      exact.has(instrument.ticker.toUpperCase()) ? 0 : 1;
    const { q, ticker, name } = criteria;

    const matches = this.instruments
      .filter((i) => i.type !== 'MONEDA')
      .filter((i) => q === undefined || contains(i.ticker, q) || contains(i.name, q))
      .filter((i) => ticker === undefined || contains(i.ticker, ticker))
      .filter((i) => name === undefined || contains(i.name, name))
      .sort((a, b) => rank(a) - rank(b) || compare(a.ticker, b.ticker) || a.id - b.id);

    return Promise.resolve({
      items: matches.slice(criteria.offset, criteria.offset + criteria.limit),
      total: matches.length,
    });
  }

  findById(id: number): Promise<Instrument | null> {
    return Promise.resolve(this.instruments.find((i) => i.id === id) ?? null);
  }

  findByIds(ids: readonly number[]): Promise<Instrument[]> {
    return Promise.resolve(this.instruments.filter((i) => ids.includes(i.id)));
  }

  findCashInstrument(): Promise<Instrument | null> {
    return Promise.resolve(
      this.instruments.find((i) => i.type === 'MONEDA' && i.ticker === 'ARS') ?? null,
    );
  }
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
