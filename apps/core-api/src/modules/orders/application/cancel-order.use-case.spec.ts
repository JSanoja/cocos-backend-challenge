import { InMemoryInstrumentRepository } from '../../../../test/fakes/in-memory-instrument.repository';
import { InMemoryOrderRepository } from '../../../../test/fakes/in-memory-order.repository';
import { LOMA, SEED_INSTRUMENTS } from '../../../../test/fixtures/instruments';
import { EMPTY_USER, SEED_ORDERS, SEED_USER } from '../../../../test/fixtures/orders';
import { CancelOrderUseCase } from './cancel-order.use-case';

// Seed: order 5 = LOMA LIMIT BUY NEW, order 2 = PAMP MARKET BUY FILLED, both of user 1.
const NEW_ORDER = 5;
const FILLED_ORDER = 2;

describe('CancelOrderUseCase (BR-11)', () => {
  let orders: InMemoryOrderRepository;
  let useCase: CancelOrderUseCase;

  beforeEach(() => {
    orders = new InMemoryOrderRepository().seed(...SEED_ORDERS);
    useCase = new CancelOrderUseCase(orders, new InMemoryInstrumentRepository(SEED_INSTRUMENTS));
  });

  it('should cancel a NEW order', async () => {
    const cancelled = await useCase.execute({ userId: SEED_USER, orderId: NEW_ORDER });

    expect(cancelled.order).toMatchObject({ id: NEW_ORDER, status: 'CANCELLED' });
    expect(orders.byId(NEW_ORDER)?.status).toBe('CANCELLED');
  });

  it('should answer the cancelled order with its instrument, like create and list do', async () => {
    const { instrument } = await useCase.execute({ userId: SEED_USER, orderId: NEW_ORDER });

    expect(instrument).toEqual(LOMA);
  });

  it('should not cancel a FILLED order', async () => {
    await expect(
      useCase.execute({ userId: SEED_USER, orderId: FILLED_ORDER }),
    ).rejects.toMatchObject({
      code: 'ORDER_NOT_CANCELLABLE',
      details: { orderId: FILLED_ORDER, status: 'FILLED' },
    });
    expect(orders.byId(FILLED_ORDER)?.status).toBe('FILLED');
  });

  it('should not cancel the same order twice', async () => {
    await useCase.execute({ userId: SEED_USER, orderId: NEW_ORDER });

    await expect(useCase.execute({ userId: SEED_USER, orderId: NEW_ORDER })).rejects.toMatchObject({
      code: 'ORDER_NOT_CANCELLABLE',
      details: { status: 'CANCELLED' },
    });
  });

  it('should not cancel an order that belongs to another user', async () => {
    await expect(useCase.execute({ userId: EMPTY_USER, orderId: NEW_ORDER })).rejects.toMatchObject(
      {
        code: 'ORDER_NOT_FOUND',
      },
    );
    expect(orders.byId(NEW_ORDER)?.status).toBe('NEW');
  });

  it('should answer the same ORDER_NOT_FOUND for a missing order, without revealing anything', async () => {
    const missing = useCase.execute({ userId: SEED_USER, orderId: 9999 });

    await expect(missing).rejects.toMatchObject({
      code: 'ORDER_NOT_FOUND',
      details: { orderId: 9999 },
    });
  });

  it('should reject an order id that is not a positive integer', async () => {
    await expect(useCase.execute({ userId: SEED_USER, orderId: 0 })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });
});
