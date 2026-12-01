import type { CancelOrderResponse, CreateOrderResponse, ListOrdersResponse } from '@app/contracts';

export const CREATE_ORDER_BODY_EXAMPLES = {
  marketBuyBySize: {
    summary: 'MARKET BUY by size',
    value: { instrumentId: 47, side: 'BUY', type: 'MARKET', size: 10 },
  },
  marketBuyByAmount: {
    summary: 'MARKET BUY by amount (pesos)',
    value: { instrumentId: 47, side: 'BUY', type: 'MARKET', amount: '10000' },
  },
  limitSell: {
    summary: 'LIMIT SELL',
    value: { instrumentId: 47, side: 'SELL', type: 'LIMIT', size: 5, price: '950.00' },
  },
  cashIn: { summary: 'Cash in (whole pesos)', value: { side: 'CASH_IN', amount: '50000' } },
  cashOut: { summary: 'Cash out (whole pesos)', value: { side: 'CASH_OUT', amount: '1000' } },
};

export const CREATED_FILLED_EXAMPLE: CreateOrderResponse = {
  order: {
    id: 17,
    instrumentId: 54,
    ticker: 'METR',
    side: 'BUY',
    type: 'MARKET',
    status: 'FILLED',
    size: 28,
    price: '229.50',
    datetime: '2026-11-30T20:41:12.000Z',
  },
};

export const CREATED_REJECTED_EXAMPLE: CreateOrderResponse = {
  order: {
    id: 18,
    instrumentId: 54,
    ticker: 'METR',
    side: 'BUY',
    type: 'MARKET',
    status: 'REJECTED',
    size: 28,
    price: '229.50',
    datetime: '2026-11-30T20:41:12.000Z',
  },
  rejectionReason: 'INSUFFICIENT_FUNDS',
};

export const CANCEL_ORDER_EXAMPLE: CancelOrderResponse = {
  order: {
    id: 13,
    instrumentId: 47,
    ticker: null,
    side: 'BUY',
    type: 'LIMIT',
    status: 'CANCELLED',
    size: 5,
    price: '900.00',
    datetime: '2026-11-30T20:35:02.000Z',
  },
};

export const LIST_ORDERS_EXAMPLE: ListOrdersResponse = {
  items: [CREATED_FILLED_EXAMPLE.order, { ...CANCEL_ORDER_EXAMPLE.order, ticker: 'PAMP' }],
};
