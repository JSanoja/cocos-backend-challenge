import { Decimal } from 'decimal.js';
import { DomainError } from '../../../shared/domain/domain-error';
import {
  isOrderSide,
  isOrderType,
  MAX_ORDER_SIZE,
  type OrderType,
} from '../../../shared/domain/order-vocabulary';

/** `NUMERIC(10,2)`: up to 99 999 999.99 (A-07). */
export const MAX_PRICE = new Decimal('99999999.99');
const MAX_AMOUNT = new Decimal(MAX_ORDER_SIZE);

/** Untyped input as it arrives over RPC: every rule is checked here (BR-10). */
export interface OrderRequestInput {
  instrumentId?: unknown;
  side?: unknown;
  type?: unknown;
  size?: unknown;
  amount?: unknown;
  price?: unknown;
}

export type TradeQuantity = { kind: 'SIZE'; size: number } | { kind: 'AMOUNT'; amount: Decimal };

export interface TradeRequest {
  readonly kind: 'TRADE';
  readonly side: 'BUY' | 'SELL';
  readonly type: OrderType;
  readonly instrumentId: number;
  readonly quantity: TradeQuantity;
  /** Only for LIMIT. */
  readonly limitPrice: Decimal | null;
}

export interface CashRequest {
  readonly kind: 'CASH';
  readonly side: 'CASH_IN' | 'CASH_OUT';
  /** Whole pesos: `orders.size` is INT and the seed stores cash with price = 1 (A-06, Q-08). */
  readonly amount: number;
}

export type OrderRequest = TradeRequest | CashRequest;

const invalid = (field: string, message: string): DomainError =>
  new DomainError('VALIDATION_ERROR', `${field} ${message}`, { field });

const present = (value: unknown): boolean => value !== undefined && value !== null;

function positiveInteger(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw invalid(field, 'must be a positive integer');
  }
  if (value > MAX_ORDER_SIZE) {
    throw invalid(field, `must be at most ${MAX_ORDER_SIZE}`);
  }
  return value;
}

/** A positive decimal with at most 2 decimals, given as a plain string or a number. */
function positiveDecimal(value: unknown, field: string, max: Decimal): Decimal {
  const text = typeof value === 'number' && Number.isFinite(value) ? String(value) : value;
  if (typeof text !== 'string' || !/^\d+(\.\d+)?$/.test(text.trim())) {
    throw invalid(field, 'must be a positive decimal number');
  }
  const decimal = new Decimal(text.trim());
  if (decimal.lte(0)) {
    throw invalid(field, 'must be greater than 0');
  }
  if (decimal.decimalPlaces() > 2) {
    throw invalid(field, 'must have at most 2 decimals');
  }
  if (decimal.gt(max)) {
    throw invalid(field, `must be at most ${max.toFixed()}`);
  }
  return decimal;
}

function cashRequest(side: 'CASH_IN' | 'CASH_OUT', input: OrderRequestInput): CashRequest {
  if (present(input.type) && input.type !== 'MARKET') {
    throw invalid('type', 'must be MARKET (or omitted) for cash transfers');
  }
  if (present(input.size)) {
    throw invalid('size', 'is not allowed for cash transfers; send amount in whole pesos');
  }
  if (present(input.price)) {
    throw invalid('price', 'is not allowed for cash transfers');
  }
  if (!present(input.amount)) {
    throw invalid('amount', 'is required for cash transfers');
  }
  const amount = positiveDecimal(input.amount, 'amount', MAX_AMOUNT);
  if (!amount.isInteger()) {
    throw invalid('amount', 'must be a whole number of pesos for cash transfers');
  }
  // instrumentId is ignored: cash always goes to the MONEDA instrument (RFC §5.1).
  return { kind: 'CASH', side, amount: amount.toNumber() };
}

function tradeRequest(side: 'BUY' | 'SELL', input: OrderRequestInput): TradeRequest {
  if (!isOrderType(input.type)) {
    throw invalid('type', 'must be MARKET or LIMIT');
  }
  if (!present(input.instrumentId)) {
    throw invalid('instrumentId', 'is required');
  }
  const instrumentId = positiveInteger(input.instrumentId, 'instrumentId');

  if (present(input.size) === present(input.amount)) {
    throw new DomainError('VALIDATION_ERROR', 'Send exactly one of size or amount', {
      fields: ['size', 'amount'],
    });
  }
  const quantity: TradeQuantity = present(input.size)
    ? { kind: 'SIZE', size: positiveInteger(input.size, 'size') }
    : { kind: 'AMOUNT', amount: positiveDecimal(input.amount, 'amount', MAX_AMOUNT) };

  let limitPrice: Decimal | null = null;
  if (input.type === 'LIMIT') {
    if (!present(input.price)) {
      throw invalid('price', 'is required for LIMIT orders');
    }
    limitPrice = positiveDecimal(input.price, 'price', MAX_PRICE);
  } else if (present(input.price)) {
    throw invalid('price', 'is not allowed for MARKET orders (the last close is used)');
  }

  return { kind: 'TRADE', side, type: input.type, instrumentId, quantity, limitPrice };
}

/** Validates the shape and the input invariants of an order (BR-10). A failure is a 400. */
export function parseOrderRequest(input: OrderRequestInput): OrderRequest {
  if (!isOrderSide(input.side)) {
    throw invalid('side', 'must be one of BUY, SELL, CASH_IN, CASH_OUT');
  }
  return input.side === 'CASH_IN' || input.side === 'CASH_OUT'
    ? cashRequest(input.side, input)
    : tradeRequest(input.side, input);
}
