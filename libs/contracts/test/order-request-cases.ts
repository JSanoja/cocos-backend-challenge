/**
 * One table, two judges (WU-07): the BFF DTO (`CreateOrderRequest`) and core-api's
 * `parseOrderRequest` must give the same verdict for every raw POST /orders body.
 * Only fields both sides know: the BFF also rejects unknown fields (forbidNonWhitelisted).
 */
export type OrderRequestCase = [description: string, body: Record<string, unknown>];

export const VALID_ORDER_REQUESTS: OrderRequestCase[] = [
  ['a MARKET BUY by size', { instrumentId: 47, side: 'BUY', type: 'MARKET', size: 10 }],
  [
    'a MARKET BUY by amount as a string',
    { instrumentId: 47, side: 'BUY', type: 'MARKET', amount: '10000' },
  ],
  [
    'a MARKET SELL by amount as a number',
    { instrumentId: 47, side: 'SELL', type: 'MARKET', amount: 10000.5 },
  ],
  [
    'a LIMIT SELL by size',
    { instrumentId: 47, side: 'SELL', type: 'LIMIT', size: 5, price: '950.00' },
  ],
  [
    'a LIMIT BUY by amount with a numeric price',
    { instrumentId: 47, side: 'BUY', type: 'LIMIT', amount: '5000', price: 950 },
  ],
  [
    'a LIMIT at the highest NUMERIC(10,2) price',
    { instrumentId: 47, side: 'BUY', type: 'LIMIT', size: 1, price: '99999999.99' },
  ],
  ['a CASH_IN', { side: 'CASH_IN', amount: '50000' }],
  ['a CASH_IN with zero cents', { side: 'CASH_IN', amount: '50000.00' }],
  [
    'a CASH_OUT with type MARKET and a numeric amount',
    { side: 'CASH_OUT', type: 'MARKET', amount: 1000 },
  ],
  [
    'a CASH_IN with an instrumentId (ignored)',
    { side: 'CASH_IN', amount: '100', instrumentId: 47 },
  ],
];

export const INVALID_ORDER_REQUESTS: OrderRequestCase[] = [
  ['an unknown side', { instrumentId: 47, side: 'SHORT', type: 'MARKET', size: 1 }],
  ['a BUY without type', { instrumentId: 47, side: 'BUY', size: 1 }],
  ['a BUY without instrumentId', { side: 'BUY', type: 'MARKET', size: 1 }],
  ['a BUY with instrumentId 0', { instrumentId: 0, side: 'BUY', type: 'MARKET', size: 1 }],
  [
    'both size and amount',
    { instrumentId: 47, side: 'BUY', type: 'MARKET', size: 1, amount: '100' },
  ],
  ['neither size nor amount', { instrumentId: 47, side: 'BUY', type: 'MARKET' }],
  ['a LIMIT without price', { instrumentId: 47, side: 'BUY', type: 'LIMIT', size: 1 }],
  ['a MARKET with price', { instrumentId: 47, side: 'BUY', type: 'MARKET', size: 1, price: '900' }],
  ['a fractional size', { instrumentId: 47, side: 'BUY', type: 'MARKET', size: 1.5 }],
  ['a zero size', { instrumentId: 47, side: 'BUY', type: 'MARKET', size: 0 }],
  ['a size above INT', { instrumentId: 47, side: 'BUY', type: 'MARKET', size: 2_147_483_648 }],
  ['a size as a string', { instrumentId: 47, side: 'BUY', type: 'MARKET', size: '10' }],
  ['a zero amount', { instrumentId: 47, side: 'BUY', type: 'MARKET', amount: '0.00' }],
  [
    'an amount with 3 decimals',
    { instrumentId: 47, side: 'BUY', type: 'MARKET', amount: '10.555' },
  ],
  ['a negative amount', { instrumentId: 47, side: 'BUY', type: 'MARKET', amount: '-5' }],
  [
    'an amount in scientific notation',
    { instrumentId: 47, side: 'BUY', type: 'MARKET', amount: '1e5' },
  ],
  ['an amount above INT', { instrumentId: 47, side: 'BUY', type: 'MARKET', amount: '2147483648' }],
  ['a float artifact amount', { instrumentId: 47, side: 'BUY', type: 'MARKET', amount: 0.1 + 0.2 }],
  [
    'a price above NUMERIC(10,2)',
    { instrumentId: 47, side: 'BUY', type: 'LIMIT', size: 1, price: '100000000.00' },
  ],
  ['a zero price', { instrumentId: 47, side: 'BUY', type: 'LIMIT', size: 1, price: '0' }],
  ['a CASH_IN with size', { side: 'CASH_IN', size: 100 }],
  ['a CASH_IN with size and amount', { side: 'CASH_IN', size: 100, amount: '100' }],
  ['a CASH_IN with price', { side: 'CASH_IN', amount: '100', price: '1' }],
  ['a CASH_IN of type LIMIT', { side: 'CASH_IN', type: 'LIMIT', amount: '100' }],
  ['a CASH_IN with cents', { side: 'CASH_IN', amount: '100.50' }],
  ['a CASH_OUT without amount', { side: 'CASH_OUT' }],
];
