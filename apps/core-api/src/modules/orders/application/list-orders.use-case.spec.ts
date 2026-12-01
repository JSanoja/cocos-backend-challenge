import { anOrder } from '../../../../test/builders/order.builder';
import { InMemoryInstrumentRepository } from '../../../../test/fakes/in-memory-instrument.repository';
import { InMemoryOrderRepository } from '../../../../test/fakes/in-memory-order.repository';
import { SEED_INSTRUMENTS } from '../../../../test/fixtures/instruments';
import { EMPTY_USER, SEED_ORDERS, SEED_USER } from '../../../../test/fixtures/orders';
import { ListOrdersUseCase } from './list-orders.use-case';

describe('ListOrdersUseCase (Q-11)', () => {
  const useCase = new ListOrdersUseCase(
    new InMemoryOrderRepository().seed(...SEED_ORDERS),
    new InMemoryInstrumentRepository(SEED_INSTRUMENTS),
  );

  it("should list the user's orders newest first, with their instrument", async () => {
    const result = await useCase.execute({ userId: SEED_USER });

    expect(result.map(({ order }) => order.id)).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(result[0].instrument?.ticker).toBe('BMA');
    expect(result.at(-1)?.instrument?.ticker).toBe('ARS');
  });

  it('should filter by status', async () => {
    const result = await useCase.execute({ userId: SEED_USER, status: 'NEW' });

    expect(result.map(({ order }) => order.id)).toEqual([7, 5]);
  });

  it('should not show orders of other users', async () => {
    expect(await useCase.execute({ userId: EMPTY_USER })).toEqual([]);
  });

  it('should still list an order whose instrument is no longer in the catalog, without it', async () => {
    const orphan = anOrder({ id: 50, userId: EMPTY_USER, instrumentId: 9999, side: 'BUY' });
    const withOrphan = new ListOrdersUseCase(
      new InMemoryOrderRepository().seed(orphan),
      new InMemoryInstrumentRepository(SEED_INSTRUMENTS),
    );

    expect(await withOrphan.execute({ userId: EMPTY_USER })).toEqual([
      { order: orphan, instrument: null },
    ]);
  });

  it('should reject an unknown status', async () => {
    await expect(useCase.execute({ userId: SEED_USER, status: 'DONE' })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      details: { field: 'status' },
    });
  });
});
