import type {
  OrderTransaction,
  UnitOfWork,
  UserLock,
} from '../../src/modules/orders/application/unit-of-work';
import type { InMemoryOrderRepository } from './in-memory-order.repository';

/**
 * Runs the work directly, but with a real per-user mutex that is held until the
 * work finishes, like `SELECT ... FOR UPDATE` inside a transaction. A use case that
 * reads balances before taking the lock will see a stale balance in tests too.
 */
export class FakeUnitOfWork implements UnitOfWork {
  /** Tail of the wait queue per user. */
  private readonly queues = new Map<number, Promise<void>>();

  constructor(
    private readonly orders: InMemoryOrderRepository,
    private readonly existingUsers: readonly number[],
  ) {}

  async run<T>(work: (tx: OrderTransaction) => Promise<T>): Promise<T> {
    const releases: Array<() => void> = [];
    const users: UserLock = {
      lock: async (userId) => {
        if (!this.existingUsers.includes(userId)) {
          return false;
        }
        const previous = this.queues.get(userId) ?? Promise.resolve();
        let release!: () => void;
        const held = new Promise<void>((resolve) => (release = resolve));
        this.queues.set(
          userId,
          previous.then(() => held),
        );
        releases.push(release);
        await previous;
        return true;
      },
    };
    try {
      return await work({ orders: this.orders, users });
    } finally {
      releases.forEach((release) => release());
    }
  }
}
