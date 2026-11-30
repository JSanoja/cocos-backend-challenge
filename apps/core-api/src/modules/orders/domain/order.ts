import type { Decimal } from 'decimal.js';
import type { OrderSide, OrderStatus, OrderType } from '../../../shared/domain/order-vocabulary';

/** A persisted order. Immutable except for the NEW → CANCELLED transition (BR-11). */
export interface Order {
  readonly id: number;
  readonly userId: number;
  readonly instrumentId: number;
  readonly side: OrderSide;
  readonly type: OrderType;
  readonly status: OrderStatus;
  readonly size: number;
  /** NULL only for a MARKET order rejected for lack of market price (A-05, A-21). */
  readonly price: Decimal | null;
  /** Server time, UTC (A-10). */
  readonly datetime: Date;
}

export type NewOrder = Omit<Order, 'id'>;

/** Only NEW orders can be cancelled (R-07). The repository's atomic update uses the same list. */
export const CANCELLABLE_STATUSES: readonly OrderStatus[] = ['NEW'];

export const isCancellable = (order: Order): boolean => CANCELLABLE_STATUSES.includes(order.status);
