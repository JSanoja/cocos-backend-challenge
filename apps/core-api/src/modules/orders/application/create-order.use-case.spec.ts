import { aCashIn } from '../../../../test/builders/order.builder';
import { FakeUnitOfWork } from '../../../../test/fakes/fake-unit-of-work';
import { FixedClock } from '../../../../test/fakes/fixed-clock';
import { InMemoryInstrumentRepository } from '../../../../test/fakes/in-memory-instrument.repository';
import { InMemoryMarketPriceReader } from '../../../../test/fakes/in-memory-market-price.reader';
import { InMemoryOrderRepository } from '../../../../test/fakes/in-memory-order.repository';
import {
  ARS,
  METR,
  PAMP,
  PGR,
  SEED_INSTRUMENTS,
  SEED_MARKET_PRICES,
} from '../../../../test/fixtures/instruments';
import { ALL_USERS, EMPTY_USER, SEED_ORDERS, SEED_USER } from '../../../../test/fixtures/orders';
import type { Order } from '../domain/order';
import { CancelOrderUseCase } from './cancel-order.use-case';
import { CreateOrderUseCase, type CreateOrderCommand } from './create-order.use-case';

const NOW = new Date('2026-11-30T15:00:00.000Z');

function setup(...seed: Order[]) {
  const orders = new InMemoryOrderRepository().seed(...seed);
  const useCase = new CreateOrderUseCase(
    new InMemoryInstrumentRepository(SEED_INSTRUMENTS),
    new InMemoryMarketPriceReader(SEED_MARKET_PRICES),
    new FakeUnitOfWork(orders, ALL_USERS),
    new FixedClock(NOW),
  );
  const send = (command: CreateOrderCommand) => useCase.execute(command);
  return { orders, send };
}

/** Persisted fields that matter for the business, with money as strings. */
const persisted = (order: Order) => ({
  userId: order.userId,
  instrumentId: order.instrumentId,
  side: order.side,
  type: order.type,
  status: order.status,
  size: order.size,
  price: order.price === null ? null : order.price.toFixed(2),
});

describe('CreateOrderUseCase', () => {
  describe('MARKET orders (R-05, BR-07)', () => {
    it('should fill a MARKET BUY at the last close when available cash is enough', async () => {
      const { orders, send } = setup(...SEED_ORDERS);

      // 700 · 229.50 = 160 650 ≤ 627 500 available (BR-09 example).
      const result = await send({
        userId: SEED_USER,
        instrumentId: METR.id,
        side: 'BUY',
        type: 'MARKET',
        size: 700,
      });

      expect(result.rejectionReason).toBeNull();
      expect(persisted(result.order)).toEqual({
        userId: SEED_USER,
        instrumentId: METR.id,
        side: 'BUY',
        type: 'MARKET',
        status: 'FILLED',
        size: 700,
        price: '229.50',
      });
      expect(orders.byId(result.order.id)).toEqual(result.order);
      expect(result.order.datetime).toEqual(NOW);
    });

    it('should reject a BUY when available cash is insufficient', async () => {
      const { orders, send } = setup(...SEED_ORDERS);

      // 3 000 · 229.50 = 688 500 > 627 500: net cash would be enough, available cash is not.
      const result = await send({
        userId: SEED_USER,
        instrumentId: METR.id,
        side: 'BUY',
        type: 'MARKET',
        size: 3000,
      });

      expect(result.rejectionReason).toBe('INSUFFICIENT_FUNDS');
      expect(persisted(orders.byId(result.order.id)!)).toMatchObject({
        status: 'REJECTED',
        size: 3000,
        price: '229.50',
      });
    });

    it('should reject a SELL when the user does not hold enough shares', async () => {
      const { orders, send } = setup(...SEED_ORDERS);

      // PAMP: 50 bought − 10 sold = 40.
      const result = await send({
        userId: SEED_USER,
        instrumentId: PAMP.id,
        side: 'SELL',
        type: 'MARKET',
        size: 41,
      });

      expect(result.rejectionReason).toBe('INSUFFICIENT_SHARES');
      expect(persisted(orders.byId(result.order.id)!)).toMatchObject({
        status: 'REJECTED',
        size: 41,
      });
    });

    it('should fill a SELL of exactly the shares held', async () => {
      const { send } = setup(...SEED_ORDERS);

      const result = await send({
        userId: SEED_USER,
        instrumentId: PAMP.id,
        side: 'SELL',
        type: 'MARKET',
        size: 40,
      });

      expect(persisted(result.order)).toMatchObject({
        status: 'FILLED',
        size: 40,
        price: '925.85',
      });
    });

    it('should reject a MARKET order on an instrument without market data', async () => {
      const { orders, send } = setup(aCashIn(EMPTY_USER, 1000));

      const result = await send({
        userId: EMPTY_USER,
        instrumentId: PGR.id,
        side: 'BUY',
        type: 'MARKET',
        size: 1,
      });

      expect(result.rejectionReason).toBe('NO_MARKET_PRICE');
      expect(persisted(orders.byId(result.order.id)!)).toMatchObject({
        status: 'REJECTED',
        size: 1,
        price: null,
      });
    });

    it('should persist a MARKET order by amount without market data with size 0 (A-21)', async () => {
      const { send } = setup(aCashIn(EMPTY_USER, 1000));

      const result = await send({
        userId: EMPTY_USER,
        instrumentId: PGR.id,
        side: 'BUY',
        type: 'MARKET',
        amount: '500',
      });

      expect(persisted(result.order)).toMatchObject({ status: 'REJECTED', size: 0, price: null });
    });
  });

  describe('orders by amount (R-04, BR-08)', () => {
    it('should compute the maximum whole number of shares when the order is sent by amount', async () => {
      const { send } = setup(...SEED_ORDERS);

      // 10 000 / 925.85 = 10.80 → 10 shares, cost 9 258.50.
      const result = await send({
        userId: SEED_USER,
        instrumentId: PAMP.id,
        side: 'BUY',
        type: 'MARKET',
        amount: '10000',
      });

      expect(persisted(result.order)).toMatchObject({
        status: 'FILLED',
        size: 10,
        price: '925.85',
      });
    });

    it('should reject an order by amount that is not enough for a single share', async () => {
      const { orders, send } = setup(...SEED_ORDERS);

      // 500 / 925.85 = 0.54 → 0 shares.
      const result = await send({
        userId: SEED_USER,
        instrumentId: PAMP.id,
        side: 'BUY',
        type: 'MARKET',
        amount: '500',
      });

      expect(result.rejectionReason).toBe('AMOUNT_TOO_LOW');
      expect(persisted(orders.byId(result.order.id)!)).toMatchObject({
        status: 'REJECTED',
        size: 0,
        price: '925.85',
      });
    });

    it('should size a LIMIT order by amount with the limit price, not the last close', async () => {
      const { send } = setup(...SEED_ORDERS);

      const result = await send({
        userId: SEED_USER,
        instrumentId: PAMP.id,
        side: 'BUY',
        type: 'LIMIT',
        amount: '10000',
        price: '1000.00',
      });

      expect(persisted(result.order)).toMatchObject({ status: 'NEW', size: 10, price: '1000.00' });
    });

    it('should reject an order by amount whose size would not fit in the orders table (A-22)', async () => {
      const { orders, send } = setup(aCashIn(EMPTY_USER, 1000));

      // 2 000 000 000 / 0.01 = 200 000 000 000 shares > 2 147 483 647 (INT).
      await expect(
        send({
          userId: EMPTY_USER,
          instrumentId: PAMP.id,
          side: 'BUY',
          type: 'LIMIT',
          amount: '2000000000',
          price: '0.01',
        }),
      ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', details: { field: 'amount' } });
      expect(orders.all()).toHaveLength(1);
    });
  });

  describe('LIMIT orders and reservations (R-06, A-01)', () => {
    it('should create a LIMIT order as NEW at the requested price', async () => {
      const { send } = setup(...SEED_ORDERS);

      const result = await send({
        userId: SEED_USER,
        instrumentId: PAMP.id,
        side: 'BUY',
        type: 'LIMIT',
        size: 10,
        price: '900.00',
      });

      expect(result.rejectionReason).toBeNull();
      expect(persisted(result.order)).toMatchObject({
        type: 'LIMIT',
        status: 'NEW',
        size: 10,
        price: '900.00',
      });
    });

    it('should count NEW LIMIT BUY orders as reserved cash', async () => {
      const { send } = setup(aCashIn(EMPTY_USER, 10000));

      const limit = await send({
        userId: EMPTY_USER,
        instrumentId: PAMP.id,
        side: 'BUY',
        type: 'LIMIT',
        size: 10,
        price: '900.00',
      });
      // 10 000 − 9 000 reserved = 1 000 available; 10 · 229.50 = 2 295.
      const market = await send({
        userId: EMPTY_USER,
        instrumentId: METR.id,
        side: 'BUY',
        type: 'MARKET',
        size: 10,
      });

      expect(limit.order.status).toBe('NEW');
      expect(market.order.status).toBe('REJECTED');
      expect(market.rejectionReason).toBe('INSUFFICIENT_FUNDS');
    });

    it('should count NEW LIMIT SELL orders as reserved shares', async () => {
      const { send } = setup(...SEED_ORDERS);

      const limit = await send({
        userId: SEED_USER,
        instrumentId: PAMP.id,
        side: 'SELL',
        type: 'LIMIT',
        size: 30,
        price: '1000.00',
      });
      // 40 held − 30 reserved = 10 available.
      const market = await send({
        userId: SEED_USER,
        instrumentId: PAMP.id,
        side: 'SELL',
        type: 'MARKET',
        size: 11,
      });

      expect(limit.order.status).toBe('NEW');
      expect(market.rejectionReason).toBe('INSUFFICIENT_SHARES');
    });

    it('should release the reserved cash when a NEW LIMIT BUY is cancelled (BR-11)', async () => {
      const { orders, send } = setup(...SEED_ORDERS);
      const cancel = new CancelOrderUseCase(
        orders,
        new InMemoryInstrumentRepository(SEED_INSTRUMENTS),
      );
      // 2 800 · 229.50 = 642 600: above 627 500 available, below 627 500 + 35 500 (LOMA, order 5).
      const buy = {
        userId: SEED_USER,
        instrumentId: METR.id,
        side: 'BUY',
        type: 'MARKET',
        size: 2800,
      } as const;

      const before = await send(buy);
      await cancel.execute({ userId: SEED_USER, orderId: 5 });
      const after = await send(buy);

      expect(before.rejectionReason).toBe('INSUFFICIENT_FUNDS');
      expect(after.order.status).toBe('FILLED');
    });
  });

  describe('cash transfers (R-09, A-06)', () => {
    it('should fill a CASH_IN and increase available cash', async () => {
      const { send } = setup();

      const cashIn = await send({ userId: EMPTY_USER, side: 'CASH_IN', amount: '50000' });
      const buy = await send({
        userId: EMPTY_USER,
        instrumentId: PAMP.id,
        side: 'BUY',
        type: 'MARKET',
        amount: '50000',
      });

      expect(persisted(cashIn.order)).toEqual({
        userId: EMPTY_USER,
        instrumentId: ARS.id,
        side: 'CASH_IN',
        type: 'MARKET',
        status: 'FILLED',
        size: 50000,
        price: '1.00',
      });
      // 50 000 / 925.85 = 54.00 → 54 shares, cost 49 995.90 ≤ 50 000.
      expect(persisted(buy.order)).toMatchObject({ status: 'FILLED', size: 54 });
    });

    it('should fill a CASH_OUT when cash is enough and reject it otherwise', async () => {
      const { send } = setup(aCashIn(EMPTY_USER, 1000));

      const first = await send({ userId: EMPTY_USER, side: 'CASH_OUT', amount: '600' });
      const second = await send({ userId: EMPTY_USER, side: 'CASH_OUT', amount: '600' });

      expect(first.order).toMatchObject({ status: 'FILLED', size: 600 });
      expect(second.order).toMatchObject({ status: 'REJECTED', size: 600 });
      expect(second.rejectionReason).toBe('INSUFFICIENT_FUNDS');
    });

    it('should always book cash on the MONEDA instrument, ignoring the instrumentId sent', async () => {
      const { send } = setup();

      const result = await send({
        userId: EMPTY_USER,
        side: 'CASH_IN',
        amount: '100',
        instrumentId: PAMP.id,
      });

      expect(result.order.instrumentId).toBe(ARS.id);
    });
  });

  describe('invalid input (BR-10): nothing is persisted', () => {
    it('should reject BUY/SELL on the MONEDA instrument (validation)', async () => {
      const { orders, send } = setup(...SEED_ORDERS);

      await expect(
        send({ userId: SEED_USER, instrumentId: ARS.id, side: 'BUY', type: 'MARKET', size: 1 }),
      ).rejects.toMatchObject({ code: 'VALIDATION_ERROR', details: { field: 'instrumentId' } });
      expect(orders.all()).toHaveLength(SEED_ORDERS.length);
    });

    it('should answer INSTRUMENT_NOT_FOUND for an unknown instrument', async () => {
      const { orders, send } = setup();

      await expect(
        send({ userId: EMPTY_USER, instrumentId: 9999, side: 'BUY', type: 'MARKET', size: 1 }),
      ).rejects.toMatchObject({ code: 'INSTRUMENT_NOT_FOUND' });
      expect(orders.all()).toEqual([]);
    });

    it('should answer USER_NOT_FOUND when the user does not exist', async () => {
      const { orders, send } = setup();

      await expect(send({ userId: 999, side: 'CASH_IN', amount: '100' })).rejects.toMatchObject({
        code: 'USER_NOT_FOUND',
      });
      expect(orders.all()).toEqual([]);
    });

    it('should reject an order with both size and amount', async () => {
      const { orders, send } = setup();

      await expect(
        send({
          userId: EMPTY_USER,
          instrumentId: PAMP.id,
          side: 'BUY',
          type: 'MARKET',
          size: 1,
          amount: '100',
        }),
      ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
      expect(orders.all()).toEqual([]);
    });
  });

  describe('broken reference data', () => {
    it('should fail a CASH_IN without persisting it when the MONEDA instrument is missing', async () => {
      const orders = new InMemoryOrderRepository();
      const useCase = new CreateOrderUseCase(
        new InMemoryInstrumentRepository(SEED_INSTRUMENTS.filter((i) => i.id !== ARS.id)),
        new InMemoryMarketPriceReader(SEED_MARKET_PRICES),
        new FakeUnitOfWork(orders, ALL_USERS),
        new FixedClock(NOW),
      );

      // Not a business outcome: the filter turns it into INTERNAL_ERROR without the message.
      await expect(
        useCase.execute({ userId: EMPTY_USER, side: 'CASH_IN', amount: '100' }),
      ).rejects.toThrow('MONEDA/ARS instrument is missing');
      expect(orders.all()).toEqual([]);
    });
  });

  describe('money and concurrency', () => {
    it('should never use floating point (e.g. 0.1 + 0.2 style prices compute exactly)', async () => {
      const { send } = setup(aCashIn(EMPTY_USER, 1));

      // 3 · 0.10 reserved leaves exactly 0.70; 7 · 0.10 = 0.70 fits.
      // With floats: 1 − 0.30000000000000004 = 0.6999999999999999 < 0.7000000000000001 → wrongly rejected.
      const first = await send({
        userId: EMPTY_USER,
        instrumentId: PAMP.id,
        side: 'BUY',
        type: 'LIMIT',
        size: 3,
        price: '0.10',
      });
      const second = await send({
        userId: EMPTY_USER,
        instrumentId: PAMP.id,
        side: 'BUY',
        type: 'LIMIT',
        size: 7,
        price: '0.10',
      });
      const third = await send({
        userId: EMPTY_USER,
        instrumentId: PAMP.id,
        side: 'BUY',
        type: 'LIMIT',
        size: 1,
        price: '0.01',
      });

      expect([first.order.status, second.order.status, third.order.status]).toEqual([
        'NEW',
        'NEW',
        'REJECTED',
      ]);
    });

    it('should not let two simultaneous orders of the same user spend the same cash (ADR-006)', async () => {
      const { orders, send } = setup(aCashIn(EMPTY_USER, 1000));
      const buy = {
        userId: EMPTY_USER,
        instrumentId: METR.id,
        side: 'BUY',
        type: 'MARKET',
        size: 4,
      } as const;

      // Each one costs 4 · 229.50 = 918; together 1 836 > 1 000.
      const results = await Promise.all([send(buy), send(buy)]);

      expect(results.map((result) => result.order.status).sort()).toEqual(['FILLED', 'REJECTED']);
      expect(
        orders.all().filter((order) => order.side === 'BUY' && order.status === 'FILLED'),
      ).toHaveLength(1);
    });
  });
});
