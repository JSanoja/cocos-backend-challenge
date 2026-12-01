import { DomainError } from '../../../shared/domain/domain-error';
import {
  INVALID_ORDER_REQUESTS,
  VALID_ORDER_REQUESTS,
} from '../../../../../../libs/contracts/test/order-request-cases';
import { parseOrderRequest, type OrderRequestInput } from './order-request';

const errorOf = (input: OrderRequestInput): DomainError => {
  try {
    parseOrderRequest(input);
  } catch (error) {
    if (error instanceof DomainError) return error;
    throw error;
  }
  throw new Error('expected a VALIDATION_ERROR');
};

describe('parseOrderRequest (BR-10)', () => {
  it('should parse a MARKET BUY by size', () => {
    expect(
      parseOrderRequest({ instrumentId: 47, side: 'BUY', type: 'MARKET', size: 10 }),
    ).toMatchObject({
      kind: 'TRADE',
      side: 'BUY',
      type: 'MARKET',
      instrumentId: 47,
      quantity: { kind: 'SIZE', size: 10 },
      limitPrice: null,
    });
  });

  it('should parse a LIMIT SELL by amount, accepting money as string or number', () => {
    const request = parseOrderRequest({
      instrumentId: 47,
      side: 'SELL',
      type: 'LIMIT',
      amount: 10000.5,
      price: '950',
    });

    expect(request).toMatchObject({ kind: 'TRADE', type: 'LIMIT' });
    if (request.kind !== 'TRADE' || request.quantity.kind !== 'AMOUNT')
      throw new Error('unexpected shape');
    expect(request.quantity.amount.toFixed(2)).toBe('10000.50');
    expect(request.limitPrice?.toFixed(2)).toBe('950.00');
  });

  it('should parse a CASH_IN in whole pesos and ignore instrumentId (RFC §5.1)', () => {
    expect(parseOrderRequest({ side: 'CASH_IN', amount: '50000', instrumentId: 47 })).toEqual({
      kind: 'CASH',
      side: 'CASH_IN',
      amount: 50000,
    });
  });

  it.each<[string, OrderRequestInput, string]>([
    ['an unknown side', { side: 'SHORT', type: 'MARKET', instrumentId: 47, size: 1 }, 'side'],
    ['a BUY without type', { side: 'BUY', instrumentId: 47, size: 1 }, 'type'],
    ['a BUY without instrument', { side: 'BUY', type: 'MARKET', size: 1 }, 'instrumentId'],
    ['a fractional size', { side: 'BUY', type: 'MARKET', instrumentId: 47, size: 1.5 }, 'size'],
    ['a zero size', { side: 'BUY', type: 'MARKET', instrumentId: 47, size: 0 }, 'size'],
    [
      'a size above INT',
      { side: 'BUY', type: 'MARKET', instrumentId: 47, size: 2_147_483_648 },
      'size',
    ],
    [
      'a negative amount',
      { side: 'BUY', type: 'MARKET', instrumentId: 47, amount: '-10' },
      'amount',
    ],
    [
      'an amount with 3 decimals',
      { side: 'BUY', type: 'MARKET', instrumentId: 47, amount: '10.001' },
      'amount',
    ],
    [
      'an amount in exponent notation',
      { side: 'BUY', type: 'MARKET', instrumentId: 47, amount: '1e3' },
      'amount',
    ],
    ['a LIMIT without price', { side: 'BUY', type: 'LIMIT', instrumentId: 47, size: 1 }, 'price'],
    [
      'a MARKET with price',
      { side: 'BUY', type: 'MARKET', instrumentId: 47, size: 1, price: '10' },
      'price',
    ],
    [
      'a price with 3 decimals',
      { side: 'BUY', type: 'LIMIT', instrumentId: 47, size: 1, price: '10.005' },
      'price',
    ],
    [
      'a price above NUMERIC(10,2)',
      { side: 'BUY', type: 'LIMIT', instrumentId: 47, size: 1, price: '100000000' },
      'price',
    ],
    ['a CASH_IN with decimals (Q-08)', { side: 'CASH_IN', amount: '100.50' }, 'amount'],
    ['a CASH_IN by size', { side: 'CASH_IN', size: 100 }, 'size'],
    ['a CASH_OUT without amount', { side: 'CASH_OUT' }, 'amount'],
    ['a LIMIT cash transfer', { side: 'CASH_IN', type: 'LIMIT', amount: '100' }, 'type'],
    ['a cash transfer with price', { side: 'CASH_OUT', amount: '100', price: '1' }, 'price'],
  ])('should reject %s', (_case, input, field) => {
    expect(errorOf(input)).toMatchObject({ code: 'VALIDATION_ERROR', details: { field } });
  });

  it.each<[string, OrderRequestInput]>([
    [
      'both size and amount',
      { side: 'BUY', type: 'MARKET', instrumentId: 47, size: 1, amount: '100' },
    ],
    ['neither size nor amount', { side: 'BUY', type: 'MARKET', instrumentId: 47 }],
  ])('should reject an order with %s', (_case, input) => {
    expect(errorOf(input)).toMatchObject({
      code: 'VALIDATION_ERROR',
      details: { fields: ['size', 'amount'] },
    });
  });

  describe('same verdict as the BFF DTO (shared table, WU-07)', () => {
    it.each(VALID_ORDER_REQUESTS)('should accept %s', (_case, body) => {
      expect(() => parseOrderRequest(body)).not.toThrow();
    });

    it.each(INVALID_ORDER_REQUESTS)('should reject %s', (_case, body) => {
      expect(errorOf(body).code).toBe('VALIDATION_ERROR');
    });
  });
});
