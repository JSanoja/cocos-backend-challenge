/** Same values as the database and the core-api domain (coding-standards.md). */
export const ORDER_SIDES = ['BUY', 'SELL', 'CASH_IN', 'CASH_OUT'] as const;
export type OrderSideDto = (typeof ORDER_SIDES)[number];

export const ORDER_TYPES = ['MARKET', 'LIMIT'] as const;
export type OrderTypeDto = (typeof ORDER_TYPES)[number];

export const ORDER_STATUSES = ['NEW', 'FILLED', 'REJECTED', 'CANCELLED'] as const;
export type OrderStatusDto = (typeof ORDER_STATUSES)[number];

export const REJECTION_REASONS = [
  'NO_MARKET_PRICE',
  'AMOUNT_TOO_LOW',
  'INSUFFICIENT_FUNDS',
  'INSUFFICIENT_SHARES',
] as const;
export type RejectionReasonDto = (typeof REJECTION_REASONS)[number];

/** Largest value of `orders.size` (Postgres INT). */
export const MAX_ORDER_SIZE = 2_147_483_647;
