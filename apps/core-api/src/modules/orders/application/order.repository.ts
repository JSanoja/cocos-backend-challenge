import type { OrderStatus } from '../../../shared/domain/order-vocabulary';
import type { NewOrder, Order } from '../domain/order';

/** Port: persistence of `orders`. */
export interface OrderRepository {
  /** Every order of the user, any status (the Ledger filters). */
  findByUser(userId: number): Promise<Order[]>;
  insert(order: NewOrder): Promise<Order>;
  /**
   * Atomic `NEW → CANCELLED` for an order of this user (BR-11). Returns the cancelled
   * order, or null when nothing changed (missing, someone else's, or not NEW).
   */
  cancelIfNew(orderId: number, userId: number): Promise<Order | null>;
  /** null when the order does not exist or belongs to another user (A-13). */
  findByIdForUser(orderId: number, userId: number): Promise<Order | null>;
  /** Newest first. */
  listByUser(userId: number, status?: OrderStatus): Promise<Order[]>;
}

export const ORDER_REPOSITORY = Symbol('ORDER_REPOSITORY');
