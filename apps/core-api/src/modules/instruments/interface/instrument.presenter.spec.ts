import { Decimal } from 'decimal.js';
import { MarketPrice } from '../domain/market-price';
import { presentInstrumentSearch } from './instrument.presenter';

describe('instrument presenter', () => {
  const pamp = { id: 47, ticker: 'PAMP', name: 'Pampa Holding S.A.', type: 'ACCIONES' as const };
  const pgr = { id: 3, ticker: 'PGR', name: 'Phoenix Global Resources', type: 'ACCIONES' as const };

  it('should present prices and returns as strings with two decimals', () => {
    const response = presentInstrumentSearch({
      items: [
        {
          instrument: pamp,
          price: new MarketPrice(47, new Decimal('925.85'), new Decimal('921.80'), '2023-07-14'),
        },
      ],
      total: 1,
      limit: 20,
      offset: 0,
    });

    expect(response).toEqual({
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
    });
  });

  it('should present an instrument without market data with null prices', () => {
    const response = presentInstrumentSearch({
      items: [{ instrument: pgr, price: null }],
      total: 1,
      limit: 20,
      offset: 0,
    });

    expect(response.items[0]).toMatchObject({
      lastPrice: null,
      priceDate: null,
      dailyReturnPct: null,
    });
  });
});
