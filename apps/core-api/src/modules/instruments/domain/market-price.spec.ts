import { Decimal } from 'decimal.js';
import { MarketPrice } from './market-price';

describe('MarketPrice', () => {
  it('should compute the daily return of PAMP from the real 2023-07-14 close', () => {
    const pamp = new MarketPrice(47, new Decimal('925.85'), new Decimal('921.80'), '2023-07-14');

    expect(pamp.dailyReturnPct()?.toFixed(2)).toBe('0.44');
  });

  it('should compute a negative daily return (METR)', () => {
    const metr = new MarketPrice(54, new Decimal('229.50'), new Decimal('232.00'), '2023-07-14');

    expect(metr.dailyReturnPct()?.toFixed(2)).toBe('-1.08');
  });

  it.each([
    ['there is no previous close', null],
    ['the previous close is zero', new Decimal(0)],
  ])('should not compute a daily return when %s', (_case, previousClose) => {
    const price = new MarketPrice(1, new Decimal('10'), previousClose, '2023-07-14');

    expect(price.dailyReturnPct()).toBeNull();
  });
});
