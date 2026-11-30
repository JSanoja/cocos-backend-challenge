import type { OrderRepository } from './order.repository';

/** Port: exclusive lock on a user for the rest of the transaction (ADR-006). */
export interface UserLock {
  /** Locks the user row; false when the user does not exist. */
  lock(userId: number): Promise<boolean>;
}

export interface OrderTransaction {
  readonly orders: OrderRepository;
  readonly users: UserLock;
}

/**
 * Port: runs `work` in one database transaction. Everything read and written
 * through `tx` is atomic; a thrown error rolls it back.
 */
export interface UnitOfWork {
  run<T>(work: (tx: OrderTransaction) => Promise<T>): Promise<T>;
}

export const UNIT_OF_WORK = Symbol('UNIT_OF_WORK');
