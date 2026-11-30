import { anOrder } from '../../../../test/builders/order.builder';
import { PAMP, PGR } from '../../../../test/fixtures/instruments';
import { presentCreatedOrder } from './order.presenter';

describe('order presenter', () => {
  it('should present a FILLED order with a 2-decimal price and an ISO UTC datetime, without rejectionReason', () => {
    const order = anOrder({
      id: 12,
      userId: 4,
      instrumentId: PAMP.id,
      side: 'BUY',
      size: 10,
      price: '925.85',
      datetime: new Date('2026-11-30T15:00:00.000Z'),
    });

    expect(presentCreatedOrder({ order, instrument: PAMP, rejectionReason: null })).toEqual({
      order: {
        id: 12,
        instrumentId: 47,
        ticker: 'PAMP',
        side: 'BUY',
        type: 'MARKET',
        status: 'FILLED',
        size: 10,
        price: '925.85',
        datetime: '2026-11-30T15:00:00.000Z',
      },
    });
  });

  it('should present a REJECTED order with its reason and a null price when there was none', () => {
    const order = anOrder({
      instrumentId: PGR.id,
      side: 'BUY',
      status: 'REJECTED',
      size: 1,
      price: null,
    });

    const response = presentCreatedOrder({
      order,
      instrument: PGR,
      rejectionReason: 'NO_MARKET_PRICE',
    });

    expect(response.order.price).toBeNull();
    expect(response.rejectionReason).toBe('NO_MARKET_PRICE');
  });
});
