import type { Order } from '../../src/modules/orders/domain/order';
import { anOrder } from '../builders/order.builder';

/** User 1 (account 10001): the only user with orders in the seed (H-14). */
export const SEED_USER = 1;
/** juan@test.com (account 10004): no orders in the seed; the user for write smoke tests. */
export const EMPTY_USER = 4;
export const ALL_USERS = [1, 2, 3, 4];

const at = (iso: string) => new Date(`${iso}Z`);

/** The 11 real orders of user 1 (verified against Neon in WU-02). */
export const SEED_ORDERS: Order[] = [
  anOrder({
    id: 1,
    instrumentId: 66,
    side: 'CASH_IN',
    type: 'MARKET',
    status: 'FILLED',
    size: 1000000,
    price: '1.00',
    datetime: at('2023-07-12T12:11:20'),
  }),
  anOrder({
    id: 2,
    instrumentId: 47,
    side: 'BUY',
    type: 'MARKET',
    status: 'FILLED',
    size: 50,
    price: '930.00',
    datetime: at('2023-07-12T12:31:20'),
  }),
  anOrder({
    id: 3,
    instrumentId: 47,
    side: 'BUY',
    type: 'LIMIT',
    status: 'CANCELLED',
    size: 50,
    price: '920.00',
    datetime: at('2023-07-12T14:21:20'),
  }),
  anOrder({
    id: 4,
    instrumentId: 47,
    side: 'SELL',
    type: 'MARKET',
    status: 'FILLED',
    size: 10,
    price: '940.00',
    datetime: at('2023-07-12T14:51:20'),
  }),
  anOrder({
    id: 5,
    instrumentId: 45,
    side: 'BUY',
    type: 'LIMIT',
    status: 'NEW',
    size: 50,
    price: '710.00',
    datetime: at('2023-07-12T15:14:20'),
  }),
  anOrder({
    id: 6,
    instrumentId: 47,
    side: 'SELL',
    type: 'MARKET',
    status: 'REJECTED',
    size: 100,
    price: '950.00',
    datetime: at('2023-07-12T16:11:20'),
  }),
  anOrder({
    id: 7,
    instrumentId: 31,
    side: 'BUY',
    type: 'LIMIT',
    status: 'NEW',
    size: 60,
    price: '1500.00',
    datetime: at('2023-07-13T11:13:20'),
  }),
  anOrder({
    id: 8,
    instrumentId: 66,
    side: 'CASH_OUT',
    type: 'MARKET',
    status: 'FILLED',
    size: 100000,
    price: '1.00',
    datetime: at('2023-07-13T12:31:20'),
  }),
  anOrder({
    id: 9,
    instrumentId: 31,
    side: 'BUY',
    type: 'LIMIT',
    status: 'FILLED',
    size: 20,
    price: '1540.00',
    datetime: at('2023-07-13T12:51:20'),
  }),
  anOrder({
    id: 10,
    instrumentId: 54,
    side: 'BUY',
    type: 'MARKET',
    status: 'FILLED',
    size: 500,
    price: '250.00',
    datetime: at('2023-07-13T14:11:20'),
  }),
  anOrder({
    id: 11,
    instrumentId: 31,
    side: 'SELL',
    type: 'MARKET',
    status: 'FILLED',
    size: 30,
    price: '1530.00',
    datetime: at('2023-07-13T15:13:20'),
  }),
];
