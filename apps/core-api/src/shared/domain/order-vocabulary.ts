/**
 * Order vocabulary with the exact values stored in `orders` (coding-standards.md).
 * Shared because both the Ledger (shared/domain) and the orders module speak it.
 */
export const ORDER_SIDES = ['BUY', 'SELL', 'CASH_IN', 'CASH_OUT'] as const;
export type OrderSide = (typeof ORDER_SIDES)[number];

export const ORDER_TYPES = ['MARKET', 'LIMIT'] as const;
export type OrderType = (typeof ORDER_TYPES)[number];

export const ORDER_STATUSES = ['NEW', 'FILLED', 'REJECTED', 'CANCELLED'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const isOrderSide = (value: unknown): value is OrderSide =>
  ORDER_SIDES.includes(value as OrderSide);
export const isOrderType = (value: unknown): value is OrderType =>
  ORDER_TYPES.includes(value as OrderType);
export const isOrderStatus = (value: unknown): value is OrderStatus =>
  ORDER_STATUSES.includes(value as OrderStatus);

export const isCashSide = (side: OrderSide): side is 'CASH_IN' | 'CASH_OUT' =>
  side === 'CASH_IN' || side === 'CASH_OUT';

/** Largest value of a Postgres INT (`orders.size`). */
export const MAX_ORDER_SIZE = 2_147_483_647;
