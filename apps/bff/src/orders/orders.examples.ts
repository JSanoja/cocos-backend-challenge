import type { CancelOrderResponse, CreateOrderResponse, ListOrdersResponse } from '@app/contracts';

/** Request bodies; the same ones the Postman collection sends (WU-09). PAMP = 47, METR = 54. */
export const CREATE_ORDER_BODY_EXAMPLES = {
  marketBuyBySize: {
    summary: 'MARKET BUY by size',
    value: { instrumentId: 47, side: 'BUY', type: 'MARKET', size: 10 },
  },
  marketBuyByAmount: {
    summary: 'MARKET BUY by amount (pesos)',
    value: { instrumentId: 47, side: 'BUY', type: 'MARKET', amount: '10000' },
  },
  limitBuy: {
    summary: 'LIMIT BUY',
    value: { instrumentId: 47, side: 'BUY', type: 'LIMIT', size: 5, price: '900.00' },
  },
  limitSell: {
    summary: 'LIMIT SELL',
    value: { instrumentId: 47, side: 'SELL', type: 'LIMIT', size: 5, price: '1000.00' },
  },
  marketSell: {
    summary: 'MARKET SELL',
    value: { instrumentId: 47, side: 'SELL', type: 'MARKET', size: 5 },
  },
  cashIn: { summary: 'Cash in (whole pesos)', value: { side: 'CASH_IN', amount: '100000' } },
  cashOut: { summary: 'Cash out (whole pesos)', value: { side: 'CASH_OUT', amount: '1000' } },
};

/** Responses captured from the Postman run against the local stack (WU-09). */
export const CREATED_FILLED_EXAMPLE: CreateOrderResponse = {
  order: {
    id: 23,
    instrumentId: 47,
    ticker: 'PAMP',
    side: 'BUY',
    type: 'MARKET',
    status: 'FILLED',
    size: 10,
    price: '925.85',
    datetime: '2026-12-01T18:10:32.691Z',
  },
};

export const CREATED_NEW_EXAMPLE: CreateOrderResponse = {
  order: {
    id: 25,
    instrumentId: 47,
    ticker: 'PAMP',
    side: 'BUY',
    type: 'LIMIT',
    status: 'NEW',
    size: 5,
    price: '900.00',
    datetime: '2026-12-01T18:10:35.291Z',
  },
};

export const CREATED_REJECTED_EXAMPLE: CreateOrderResponse = {
  order: {
    id: 29,
    instrumentId: 54,
    ticker: 'METR',
    side: 'BUY',
    type: 'MARKET',
    status: 'REJECTED',
    size: 1000000,
    price: '229.50',
    datetime: '2026-12-01T18:10:40.458Z',
  },
  rejectionReason: 'INSUFFICIENT_FUNDS',
};

export const CANCEL_ORDER_EXAMPLE: CancelOrderResponse = {
  order: { ...CREATED_NEW_EXAMPLE.order, ticker: null, status: 'CANCELLED' },
};

export const LIST_ORDERS_EXAMPLE: ListOrdersResponse = {
  items: [CREATED_FILLED_EXAMPLE.order, { ...CANCEL_ORDER_EXAMPLE.order, ticker: 'PAMP' }],
};
