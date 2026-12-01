// Nest loads reflect-metadata in the apps; a bare test must load it.
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { INVALID_ORDER_REQUESTS, VALID_ORDER_REQUESTS } from '../../test/order-request-cases';
import { CreateOrderRequest } from './create-order.request';

/** Same options as the BFF ValidationPipe (coding-standards.md). */
const validate = (body: Record<string, unknown>) => {
  const dto = plainToInstance(CreateOrderRequest, body);
  const errors = validateSync(dto, { whitelist: true, forbidNonWhitelisted: true });
  return { dto, errors };
};

describe('CreateOrderRequest in the BFF (RFC §5.1, BR-10)', () => {
  it.each(VALID_ORDER_REQUESTS)('should accept %s', (_case, body) => {
    expect(validate(body).errors).toEqual([]);
  });

  it.each(INVALID_ORDER_REQUESTS)('should reject %s', (_case, body) => {
    expect(validate(body).errors).not.toEqual([]);
  });

  // Field rules name the offending field (restored from WU-04; `order` may also fail).
  it.each([
    ['side', { side: 'SHORT', amount: '1' }],
    ['type', { side: 'BUY', type: 'STOP', size: 1 }],
    ['size', { side: 'BUY', type: 'MARKET', size: 1.5 }],
    ['amount', { side: 'BUY', type: 'MARKET', amount: '10.001' }],
    ['amount', { side: 'BUY', type: 'MARKET', amount: '-5' }],
    ['price', { side: 'BUY', type: 'LIMIT', size: 1, price: '1e3' }],
  ])('should name the invalid field %s', (field, body) => {
    expect(validate(body).errors.map((error) => error.property)).toContain(field);
  });

  it('should normalize money to a string before the RPC (golden rule 3)', () => {
    const { dto } = validate({
      instrumentId: 47,
      side: 'BUY',
      type: 'LIMIT',
      amount: 10000.5,
      price: 950,
    });

    expect(dto).toMatchObject({ amount: '10000.5', price: '950' });
  });

  it('should explain a cross-field error under `order`', () => {
    const [error] = validate({ instrumentId: 47, side: 'BUY', type: 'LIMIT', size: 1 }).errors;

    expect(error.property).toBe('order');
    expect(Object.values(error.constraints ?? {})).toEqual(['price is required for LIMIT orders']);
  });

  it('should reject a userId in the body (golden rule 4)', () => {
    const { errors } = validate({ side: 'CASH_IN', amount: '100', userId: 1 });

    expect(errors.map((error) => error.property)).toEqual(['userId']);
  });
});
