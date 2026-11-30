// Nest loads reflect-metadata in the apps; a bare test must load it for the decorators.
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateOrderRequest } from './create-order.request';

/** Same options the BFF ValidationPipe uses (coding-standards.md). */
const validate = (body: Record<string, unknown>) => {
  const dto = plainToInstance(CreateOrderRequest, body);
  const errors = validateSync(dto, { whitelist: true, forbidNonWhitelisted: true });
  return { dto, errors: errors.map((e) => e.property) };
};

describe('CreateOrderRequest', () => {
  it('should accept money as a number and carry it as a string', () => {
    const { dto, errors } = validate({
      instrumentId: 47,
      side: 'BUY',
      type: 'LIMIT',
      size: 5,
      price: 950.5,
    });

    expect(errors).toEqual([]);
    expect(dto.price).toBe('950.5');
  });

  it('should accept a cash transfer without type nor instrument', () => {
    expect(validate({ side: 'CASH_IN', amount: '50000' }).errors).toEqual([]);
  });

  it.each([
    ['side', { side: 'SHORT', amount: '1' }],
    ['type', { side: 'BUY', type: 'STOP', size: 1 }],
    ['size', { side: 'BUY', type: 'MARKET', size: 1.5 }],
    ['amount', { side: 'BUY', type: 'MARKET', amount: '10.001' }],
    ['amount', { side: 'BUY', type: 'MARKET', amount: '-5' }],
    ['price', { side: 'BUY', type: 'LIMIT', size: 1, price: '1e3' }],
  ])('should reject an invalid %s', (field, body) => {
    expect(validate(body).errors).toEqual([field]);
  });

  it('should reject a userId in the body (golden rule 4)', () => {
    expect(validate({ side: 'CASH_IN', amount: '1', userId: 1 }).errors).toEqual(['userId']);
  });
});
