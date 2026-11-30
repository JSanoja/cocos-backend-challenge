/**
 * Public API of the orders module for other modules (architecture.md). Portfolio only
 * reads a user's orders to build the Ledger, so it gets the narrow `UserOrdersReader`.
 */
import type { OrderRepository } from './order.repository';

export { ORDER_REPOSITORY } from './order.repository';
export type UserOrdersReader = Pick<OrderRepository, 'findByUser'>;
export type { Order } from '../domain/order';
