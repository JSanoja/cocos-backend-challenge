import { anOrder } from '../../../../test/builders/order.builder';
import { SEED_ORDERS } from '../../../../test/fixtures/orders';
import { Ledger } from './ledger';

const PAMP = 47;
const METR = 54;
const BMA = 31;
const LOMA = 45;

describe('Ledger', () => {
  describe('seed user 1 (03-business-rules.md, recalculated against Neon in WU-02)', () => {
    const ledger = Ledger.from(SEED_ORDERS);

    it('should compute net cash from FILLED orders only (BR-01)', () => {
      expect(ledger.netCash.toFixed(2)).toBe('753000.00');
    });

    it('should reserve the cash of NEW LIMIT BUY orders and subtract it from available cash (BR-02)', () => {
      expect(ledger.reservedCash.toFixed(2)).toBe('125500.00'); // LOMA 50 @ 710 + BMA 60 @ 1500
      expect(ledger.availableCash.toFixed(2)).toBe('627500.00');
    });

    it('should compute quantities from FILLED BUY and SELL orders (BR-03)', () => {
      expect(ledger.holding(PAMP).quantity).toBe(40);
      expect(ledger.holding(METR).quantity).toBe(500);
      expect(ledger.holding(BMA).quantity).toBe(-10); // inconsistent seed data (H-06)
    });

    it('should keep the weighted average cost after a SELL (BR-04)', () => {
      expect(ledger.holding(PAMP).averageCost.toFixed(2)).toBe('930.00');
      expect(ledger.holding(METR).averageCost.toFixed(2)).toBe('250.00');
    });

    it('should ignore REJECTED, CANCELLED and NEW orders for positions', () => {
      // LOMA only has a NEW LIMIT BUY: no position, only reserved cash.
      expect(ledger.holding(LOMA).quantity).toBe(0);
    });
  });

  it('should weight the average cost by size across several BUYs', () => {
    const ledger = Ledger.from([
      anOrder({
        side: 'BUY',
        instrumentId: PAMP,
        size: 10,
        price: '100.00',
        datetime: new Date('2023-01-01T00:00:00Z'),
      }),
      anOrder({
        side: 'BUY',
        instrumentId: PAMP,
        size: 30,
        price: '200.00',
        datetime: new Date('2023-01-02T00:00:00Z'),
      }),
      anOrder({
        side: 'SELL',
        instrumentId: PAMP,
        size: 20,
        price: '300.00',
        datetime: new Date('2023-01-03T00:00:00Z'),
      }),
    ]);

    // (10·100 + 30·200) / 40 = 175; the SELL keeps it.
    expect(ledger.holding(PAMP)).toMatchObject({ quantity: 20 });
    expect(ledger.holding(PAMP).averageCost.toFixed(2)).toBe('175.00');
  });

  it('should restart the average cost when a closed position is bought again', () => {
    const ledger = Ledger.from([
      anOrder({
        side: 'BUY',
        instrumentId: PAMP,
        size: 10,
        price: '100.00',
        datetime: new Date('2023-01-01T00:00:00Z'),
      }),
      anOrder({
        side: 'SELL',
        instrumentId: PAMP,
        size: 10,
        price: '120.00',
        datetime: new Date('2023-01-02T00:00:00Z'),
      }),
      anOrder({
        side: 'BUY',
        instrumentId: PAMP,
        size: 5,
        price: '50.00',
        datetime: new Date('2023-01-03T00:00:00Z'),
      }),
    ]);

    expect(ledger.holding(PAMP).averageCost.toFixed(2)).toBe('50.00');
  });

  it('should process orders chronologically, not in the order they are given', () => {
    const late = anOrder({
      side: 'BUY',
      instrumentId: PAMP,
      size: 10,
      price: '300.00',
      datetime: new Date('2023-01-03T00:00:00Z'),
    });
    const sellBetween = anOrder({
      side: 'SELL',
      instrumentId: PAMP,
      size: 10,
      price: '150.00',
      datetime: new Date('2023-01-02T00:00:00Z'),
    });
    const early = anOrder({
      side: 'BUY',
      instrumentId: PAMP,
      size: 10,
      price: '100.00',
      datetime: new Date('2023-01-01T00:00:00Z'),
    });

    // early BUY → SELL closes it → late BUY starts over at 300.
    expect(Ledger.from([late, sellBetween, early]).holding(PAMP).averageCost.toFixed(2)).toBe(
      '300.00',
    );
  });

  it('should reserve the shares of NEW LIMIT SELL orders', () => {
    const ledger = Ledger.from([
      anOrder({ side: 'BUY', instrumentId: PAMP, size: 40, price: '930.00' }),
      anOrder({
        side: 'SELL',
        type: 'LIMIT',
        status: 'NEW',
        instrumentId: PAMP,
        size: 30,
        price: '1000.00',
      }),
    ]);

    expect(ledger.holding(PAMP)).toMatchObject({
      quantity: 40,
      reservedShares: 30,
      availableShares: 10,
    });
  });

  it('should compute money exactly where floating point would drift', () => {
    const ledger = Ledger.from([
      anOrder({ side: 'CASH_IN', size: 1 }),
      anOrder({
        side: 'BUY',
        type: 'LIMIT',
        status: 'NEW',
        instrumentId: PAMP,
        size: 3,
        price: '0.10',
      }),
    ]);

    // 1 − 3 · 0.10 is exactly 0.70 (with floats: 0.6999999999999999).
    expect(ledger.availableCash.toString()).toBe('0.7');
  });

  it('should refuse to compute balances from a FILLED order without price instead of guessing', () => {
    const broken = anOrder({
      id: 77,
      side: 'BUY',
      status: 'FILLED',
      instrumentId: PAMP,
      size: 1,
      price: null,
    });

    expect(() => Ledger.from([anOrder({ side: 'CASH_IN', size: 1000 }), broken])).toThrow(
      'order 77 (FILLED BUY) has no price',
    );
  });

  it('should start from zero for a user without orders', () => {
    const ledger = Ledger.from([]);

    expect(ledger.availableCash.isZero()).toBe(true);
    expect(ledger.holding(PAMP)).toMatchObject({ quantity: 0, availableShares: 0 });
  });
});
