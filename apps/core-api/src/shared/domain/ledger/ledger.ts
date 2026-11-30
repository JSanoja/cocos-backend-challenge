import { Decimal } from 'decimal.js';
import type { OrderSide, OrderStatus, OrderType } from '../order-vocabulary';

/** The slice of an order the Ledger needs. Any `Order` satisfies it structurally. */
export interface LedgerOrder {
  readonly id: number;
  readonly instrumentId: number;
  readonly side: OrderSide;
  readonly type: OrderType;
  readonly status: OrderStatus;
  readonly size: number;
  readonly price: Decimal | null;
  readonly datetime: Date;
}

export interface Holding {
  readonly instrumentId: number;
  /** Σ BUY − Σ SELL of FILLED orders (BR-03). Can be ≤ 0 with inconsistent seed data (H-06). */
  readonly quantity: number;
  /** Σ size of SELL LIMIT orders still NEW. */
  readonly reservedShares: number;
  /** quantity − reservedShares: what a new SELL may use (BR-09). */
  readonly availableShares: number;
  /** Weighted average cost of the open position (BR-04); 0 when quantity ≤ 0. */
  readonly averageCost: Decimal;
}

interface MutableHolding {
  quantity: number;
  reservedShares: number;
  averageCost: Decimal;
}

const ZERO = new Decimal(0);

const priceOf = (order: LedgerOrder): Decimal => {
  if (order.price === null) {
    throw new Error(`order ${order.id} (${order.status} ${order.side}) has no price`);
  }
  return order.price;
};

/**
 * Pure balance computation over a user's orders (ADR-010, BR-01..BR-04).
 * - Cash: FILLED CASH_IN/CASH_OUT move `size` pesos; FILLED BUY/SELL move size · price.
 * - Reservations (A-01): NEW LIMIT BUY reserves size · price; NEW LIMIT SELL reserves shares.
 * - Average cost: FILLED orders in chronological order; a SELL keeps the average,
 *   a position that reaches ≤ 0 resets it, and a BUY on a position ≤ 0 starts over.
 * REJECTED and CANCELLED orders never count.
 */
export class Ledger {
  private constructor(
    readonly netCash: Decimal,
    readonly reservedCash: Decimal,
    private readonly byInstrument: ReadonlyMap<number, Holding>,
  ) {}

  /** Cash a new BUY or CASH_OUT may use (BR-02). */
  get availableCash(): Decimal {
    return this.netCash.minus(this.reservedCash);
  }

  holding(instrumentId: number): Holding {
    return (
      this.byInstrument.get(instrumentId) ?? {
        instrumentId,
        quantity: 0,
        reservedShares: 0,
        availableShares: 0,
        averageCost: ZERO,
      }
    );
  }

  holdings(): Holding[] {
    return [...this.byInstrument.values()];
  }

  static from(orders: readonly LedgerOrder[]): Ledger {
    let netCash = ZERO;
    let reservedCash = ZERO;
    const positions = new Map<number, MutableHolding>();
    const position = (instrumentId: number): MutableHolding => {
      let current = positions.get(instrumentId);
      if (current === undefined) {
        current = { quantity: 0, reservedShares: 0, averageCost: ZERO };
        positions.set(instrumentId, current);
      }
      return current;
    };

    const chronological = [...orders].sort(
      (a, b) => a.datetime.getTime() - b.datetime.getTime() || a.id - b.id,
    );

    for (const order of chronological) {
      if (order.status === 'FILLED') {
        switch (order.side) {
          case 'CASH_IN':
            netCash = netCash.plus(order.size);
            break;
          case 'CASH_OUT':
            netCash = netCash.minus(order.size);
            break;
          case 'BUY': {
            const price = priceOf(order);
            netCash = netCash.minus(price.times(order.size));
            const held = position(order.instrumentId);
            held.averageCost =
              held.quantity > 0
                ? held.averageCost
                    .times(held.quantity)
                    .plus(price.times(order.size))
                    .div(held.quantity + order.size)
                : price;
            held.quantity += order.size;
            break;
          }
          case 'SELL': {
            netCash = netCash.plus(priceOf(order).times(order.size));
            const held = position(order.instrumentId);
            held.quantity -= order.size;
            if (held.quantity <= 0) {
              held.averageCost = ZERO;
            }
            break;
          }
        }
      } else if (order.status === 'NEW' && order.type === 'LIMIT') {
        if (order.side === 'BUY') {
          reservedCash = reservedCash.plus(priceOf(order).times(order.size));
        } else if (order.side === 'SELL') {
          position(order.instrumentId).reservedShares += order.size;
        }
      }
    }

    const holdings = new Map<number, Holding>();
    for (const [instrumentId, held] of positions) {
      holdings.set(instrumentId, {
        instrumentId,
        quantity: held.quantity,
        reservedShares: held.reservedShares,
        availableShares: held.quantity - held.reservedShares,
        averageCost: held.averageCost,
      });
    }
    return new Ledger(netCash, reservedCash, holdings);
  }
}
