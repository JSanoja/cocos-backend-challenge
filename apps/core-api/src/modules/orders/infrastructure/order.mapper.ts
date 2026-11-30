import { isOrderSide, isOrderStatus, isOrderType } from '../../../shared/domain/order-vocabulary';
import type { NewOrder, Order } from '../domain/order';
import type { OrderOrmEntity } from './order.orm-entity';

/**
 * ORM → domain. No CHECK constraints in the database (ADR-008): enums and required
 * columns are narrowed here; anything else is corrupt data and fails loudly.
 */
export function toOrder(row: OrderOrmEntity): Order {
  const { id, userId, instrumentId, size, datetime, side, type, status } = row;
  if (userId === null || instrumentId === null || size === null || datetime === null) {
    throw new Error(`orders.id=${id} has a NULL userid, instrumentid, size or datetime`);
  }
  if (!isOrderSide(side) || !isOrderType(type) || !isOrderStatus(status)) {
    throw new Error(`orders.id=${id} has an unknown side, type or status`);
  }
  return { id, userId, instrumentId, side, type, status, size, price: row.price, datetime };
}

/** Domain → ORM, for inserts (the id comes from the sequence). */
export function toOrmValues(order: NewOrder): Omit<OrderOrmEntity, 'id'> {
  return {
    userId: order.userId,
    instrumentId: order.instrumentId,
    side: order.side,
    type: order.type,
    status: order.status,
    size: order.size,
    price: order.price,
    datetime: order.datetime,
  };
}
