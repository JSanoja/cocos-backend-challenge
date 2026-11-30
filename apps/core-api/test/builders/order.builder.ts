import { Decimal } from 'decimal.js';
import type { Order } from '../../src/modules/orders/domain/order';

let nextId = 1000;

/** An order with sensible defaults; amounts as strings (functional-test skill). */
export const anOrder = (
  overrides: Partial<Omit<Order, 'price'>> & { price?: string | null } = {},
): Order => {
  const { price = '1.00', ...rest } = overrides;
  return {
    id: nextId++,
    userId: 1,
    instrumentId: 66,
    side: 'CASH_IN',
    type: 'MARKET',
    status: 'FILLED',
    size: 1,
    datetime: new Date('2023-07-12T00:00:00Z'),
    ...rest,
    price: price === null ? null : new Decimal(price),
  };
};

/** A FILLED CASH_IN of whole pesos on ARS (id 66), like the seed. */
export const aCashIn = (userId: number, pesos: number, datetime = '2023-07-12T00:00:00Z'): Order =>
  anOrder({ userId, side: 'CASH_IN', size: pesos, price: '1.00', datetime: new Date(datetime) });
