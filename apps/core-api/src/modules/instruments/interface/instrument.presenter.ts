import type { InstrumentSearchItemDto, InstrumentSearchResponse } from '@app/contracts';
import { toFixed2OrNull } from '../../../shared/interface/decimal-format';
import type {
  InstrumentSearchResult,
  InstrumentWithPrice,
} from '../application/search-instruments.use-case';

export function presentInstrument({
  instrument,
  price,
}: InstrumentWithPrice): InstrumentSearchItemDto {
  return {
    id: instrument.id,
    ticker: instrument.ticker,
    name: instrument.name,
    type: instrument.type,
    lastPrice: price ? toFixed2OrNull(price.close) : null,
    priceDate: price ? price.date : null,
    dailyReturnPct: price ? toFixed2OrNull(price.dailyReturnPct()) : null,
  };
}

export function presentInstrumentSearch(result: InstrumentSearchResult): InstrumentSearchResponse {
  return {
    items: result.items.map(presentInstrument),
    total: result.total,
    limit: result.limit,
    offset: result.offset,
  };
}
