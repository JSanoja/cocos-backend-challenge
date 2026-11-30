import type { Repository } from 'typeorm';
import type { OrderStatus } from '../../../shared/domain/order-vocabulary';
import type { OrderRepository } from '../application/order.repository';
import { CANCELLABLE_STATUSES, type NewOrder, type Order } from '../domain/order';
import { toOrder, toOrmValues } from './order.mapper';
import { OrderOrmEntity } from './order.orm-entity';

/**
 * Built with whatever `Repository` it gets: the default one (cancel, list) or one
 * bound to a transaction's EntityManager (create, via TypeOrmUnitOfWork).
 */
export class TypeOrmOrderRepository implements OrderRepository {
  constructor(private readonly orders: Repository<OrderOrmEntity>) {}

  async findByUser(userId: number): Promise<Order[]> {
    const rows = await this.orders.find({
      where: { userId },
      order: { datetime: 'ASC', id: 'ASC' },
    });
    return rows.map(toOrder);
  }

  async insert(order: NewOrder): Promise<Order> {
    const saved = await this.orders.save(this.orders.create(toOrmValues(order)));
    return toOrder(saved);
  }

  async cancelIfNew(orderId: number, userId: number): Promise<Order | null> {
    // Single conditional UPDATE: the status check and the write cannot interleave (BR-11).
    const result = await this.orders
      .createQueryBuilder()
      .update(OrderOrmEntity)
      .set({ status: 'CANCELLED' })
      .where('id = :orderId AND userid = :userId AND status IN (:...cancellable)', {
        orderId,
        userId,
        cancellable: CANCELLABLE_STATUSES,
      })
      .execute();
    return result.affected === 1 ? this.findByIdForUser(orderId, userId) : null;
  }

  async findByIdForUser(orderId: number, userId: number): Promise<Order | null> {
    const row = await this.orders.findOneBy({ id: orderId, userId });
    return row ? toOrder(row) : null;
  }

  async listByUser(userId: number, status?: OrderStatus): Promise<Order[]> {
    const rows = await this.orders.find({
      where: status === undefined ? { userId } : { userId, status },
      order: { datetime: 'DESC', id: 'DESC' },
    });
    return rows.map(toOrder);
  }
}
