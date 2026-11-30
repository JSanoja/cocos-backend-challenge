import { Decimal } from 'decimal.js';
import { DomainError } from '../../../shared/domain/domain-error';
import type { Ledger } from '../../../shared/domain/ledger/ledger';
import {
  MAX_ORDER_SIZE,
  type OrderStatus,
  type OrderType,
} from '../../../shared/domain/order-vocabulary';
import type { CashRequest, OrderRequest, TradeRequest } from './order-request';
import type { RejectionReason } from './rejection-reason';

/** What gets persisted for a valid request: the market's answer. */
export interface OrderDecision {
  readonly type: OrderType;
  readonly status: OrderStatus;
  readonly size: number;
  readonly price: Decimal | null;
  readonly rejectionReason: RejectionReason | null;
}

const CASH_PRICE = new Decimal(1);

function decideCash(request: CashRequest, ledger: Ledger): OrderDecision {
  const accepted: OrderDecision = {
    type: 'MARKET',
    status: 'FILLED',
    size: request.amount,
    price: CASH_PRICE,
    rejectionReason: null,
  };
  if (request.side === 'CASH_OUT' && ledger.availableCash.lt(request.amount)) {
    return { ...accepted, status: 'REJECTED', rejectionReason: 'INSUFFICIENT_FUNDS' };
  }
  return accepted;
}

function decideTrade(
  request: TradeRequest,
  ledger: Ledger,
  lastClose: Decimal | null,
): OrderDecision {
  const sizeAsSent = request.quantity.kind === 'SIZE' ? request.quantity.size : 0;

  // BR-07: MARKET executes at the last close, LIMIT at the requested price.
  const price = request.type === 'MARKET' ? lastClose : request.limitPrice;
  if (price === null) {
    // Q-04 / A-05 / A-21: valid request, but the market cannot price it.
    return {
      type: request.type,
      status: 'REJECTED',
      size: sizeAsSent,
      price: null,
      rejectionReason: 'NO_MARKET_PRICE',
    };
  }

  // BR-08: by amount → the maximum whole number of shares.
  const size =
    request.quantity.kind === 'SIZE'
      ? request.quantity.size
      : request.quantity.amount.div(price).floor().toNumber();
  if (size > MAX_ORDER_SIZE) {
    // A-22: cannot be stored in orders.size (INT).
    throw new DomainError('VALIDATION_ERROR', 'The resulting size exceeds the maximum order size', {
      field: 'amount',
    });
  }

  const decided = (status: OrderStatus, rejectionReason: RejectionReason | null = null) => ({
    type: request.type,
    status,
    size,
    price,
    rejectionReason,
  });

  if (size === 0) {
    return decided('REJECTED', 'AMOUNT_TOO_LOW');
  }

  // BR-09: enough available cash (BUY) or available shares (SELL), reservations included.
  const enough =
    request.side === 'BUY'
      ? price.times(size).lte(ledger.availableCash)
      : size <= ledger.holding(request.instrumentId).availableShares;
  if (!enough) {
    return decided(
      'REJECTED',
      request.side === 'BUY' ? 'INSUFFICIENT_FUNDS' : 'INSUFFICIENT_SHARES',
    );
  }

  // R-05 / R-06: MARKET fills immediately, LIMIT waits as NEW (no matching engine, A-14).
  return decided(request.type === 'MARKET' ? 'FILLED' : 'NEW');
}

/**
 * Decides the outcome of a validated order against the user's balances.
 * Pure: no I/O, no clock. `lastClose` is only relevant for MARKET trades.
 */
export function decideOrder(
  request: OrderRequest,
  ledger: Ledger,
  lastClose: Decimal | null,
): OrderDecision {
  return request.kind === 'CASH'
    ? decideCash(request, ledger)
    : decideTrade(request, ledger, lastClose);
}
