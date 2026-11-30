import { Injectable } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import type { OrderTransaction, UnitOfWork, UserLock } from '../application/unit-of-work';
import { OrderOrmEntity } from './order.orm-entity';
import { TypeOrmOrderRepository } from './typeorm-order.repository';

/**
 * `SELECT ... FOR UPDATE` on the user row (ADR-006). Plain parameterized SQL so the
 * orders module does not import another module's ORM entity (architecture.md).
 */
class SqlUserLock implements UserLock {
  constructor(private readonly manager: EntityManager) {}

  async lock(userId: number): Promise<boolean> {
    const rows: unknown[] = await this.manager.query(
      'SELECT id FROM users WHERE id = $1 FOR UPDATE',
      [userId],
    );
    return rows.length === 1;
  }
}

/**
 * READ COMMITTED transaction: after the lock, every statement sees the orders
 * committed by the previous holder. Works on Neon's pooled endpoint because the
 * lock lives inside the explicit transaction (ADR-005).
 */
@Injectable()
export class TypeOrmUnitOfWork implements UnitOfWork {
  constructor(private readonly dataSource: DataSource) {}

  run<T>(work: (tx: OrderTransaction) => Promise<T>): Promise<T> {
    return this.dataSource.transaction('READ COMMITTED', (manager) =>
      work({
        orders: new TypeOrmOrderRepository(manager.getRepository(OrderOrmEntity)),
        users: new SqlUserLock(manager),
      }),
    );
  }
}
