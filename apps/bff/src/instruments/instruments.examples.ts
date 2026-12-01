import type { InstrumentSearchResponse } from '@app/contracts';

/** GET /instruments?q=pampa against the seed. */
export const INSTRUMENT_SEARCH_EXAMPLE: InstrumentSearchResponse = {
  items: [
    {
      id: 47,
      ticker: 'PAMP',
      name: 'Pampa Holding S.A.',
      type: 'ACCIONES',
      lastPrice: '925.85',
      priceDate: '2023-07-14',
      dailyReturnPct: '0.44',
    },
  ],
  total: 1,
  limit: 20,
  offset: 0,
};
