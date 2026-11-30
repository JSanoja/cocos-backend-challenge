import { Inject, Injectable } from '@nestjs/common';
import type { Instrument } from '../domain/instrument';
import {
  InstrumentSearchCriteria,
  type InstrumentSearchInput,
} from '../domain/instrument-search-criteria';
import type { MarketPrice } from '../domain/market-price';
import { INSTRUMENT_REPOSITORY, type InstrumentRepository } from './instrument.repository';
import { MARKET_PRICE_READER, type MarketPriceReader } from './market-price.reader';

export interface InstrumentWithPrice {
  instrument: Instrument;
  /** null when the instrument has no market data (e.g. PGR, IRCP: H-04). */
  price: MarketPrice | null;
}

export interface InstrumentSearchResult {
  items: InstrumentWithPrice[];
  total: number;
  limit: number;
  offset: number;
}

/** BR-12: search the tradable catalog and attach the latest price of each result. */
@Injectable()
export class SearchInstrumentsUseCase {
  constructor(
    @Inject(INSTRUMENT_REPOSITORY) private readonly instruments: InstrumentRepository,
    @Inject(MARKET_PRICE_READER) private readonly prices: MarketPriceReader,
  ) {}

  async execute(input: InstrumentSearchInput): Promise<InstrumentSearchResult> {
    const criteria = InstrumentSearchCriteria.create(input);
    const page = await this.instruments.search(criteria);

    // One price lookup for the whole page (no N+1).
    const prices =
      page.items.length > 0
        ? await this.prices.getLatest(page.items.map((instrument) => instrument.id))
        : new Map<number, MarketPrice>();

    return {
      items: page.items.map((instrument) => ({
        instrument,
        price: prices.get(instrument.id) ?? null,
      })),
      total: page.total,
      limit: criteria.limit,
      offset: criteria.offset,
    };
  }
}
