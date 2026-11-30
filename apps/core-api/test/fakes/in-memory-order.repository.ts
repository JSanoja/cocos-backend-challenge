import type { OrderStatus } from '../../src/shared/domain/order-vocabulary';
import type { OrderRepository } from '../../src/modules/orders/application/order.repository';
import {
  CANCELLABLE_STATUSES,
  type NewOrder,
  type Order,
} from '../../src/modules/orders/domain/order';

/** In-memory `orders` table with the same contract as TypeOrmOrderRepository. */
export class InMemoryOrderRepository implements OrderRepository {
  private rows: Order[] = [];
  private nextId = 1;

  seed(...orders: Order[]): this {
    this.rows.push(...orders);
    this.nextId = Math.max(this.nextId, ...orders.map((order) => order.id + 1));
    return this;
  }

  all(): Order[] {
    return [...this.rows];
  }

  byId(id: number): Order | undefined {
    return this.rows.find((order) => order.id === id);
  }

  findByUser(userId: number): Promise<Order[]> {
    return Promise.resolve(this.rows.filter((order) => order.userId === userId));
  }

  insert(order: NewOrder): Promise<Order> {
    const saved: Order = { ...order, id: this.nextId++ };
    this.rows.push(saved);
    return Promise.resolve(saved);
  }

  cancelIfNew(orderId: number, userId: number): Promise<Order | null> {
    const index = this.rows.findIndex(
      (order) =>
        order.id === orderId &&
        order.userId === userId &&
        CANCELLABLE_STATUSES.includes(order.status),
    );
    if (index === -1) {
      return Promise.resolve(null);
    }
    const cancelled: Order = { ...this.rows[index], status: 'CANCELLED' };
    this.rows[index] = cancelled;
    return Promise.resolve(cancelled);
  }

  findByIdForUser(orderId: number, userId: number): Promise<Order | null> {
    return Promise.resolve(
      this.rows.find((order) => order.id === orderId && order.userId === userId) ?? null,
    );
  }

  listByUser(userId: number, status?: OrderStatus): Promise<Order[]> {
    return Promise.resolve(
      this.rows
        .filter(
          (order) => order.userId === userId && (status === undefined || order.status === status),
        )
        .sort((a, b) => b.datetime.getTime() - a.datetime.getTime() || b.id - a.id),
    );
  }
}
