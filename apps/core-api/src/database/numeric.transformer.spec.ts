import { Decimal } from 'decimal.js';
import { ColumnNumericTransformer } from './numeric.transformer';

describe('ColumnNumericTransformer', () => {
  const transformer = new ColumnNumericTransformer();

  it('should read a NUMERIC string as an exact Decimal', () => {
    const price = transformer.from('925.85');

    expect(price).toBeInstanceOf(Decimal);
    expect(price?.toFixed(2)).toBe('925.85');
  });

  it('should keep cents exact where a float would drift', () => {
    const total = transformer.from('0.10')!.plus(transformer.from('0.20')!);

    expect(total.toFixed()).toBe('0.3');
  });

  it('should write a Decimal as a plain string, without rounding or exponent notation', () => {
    expect(transformer.to(new Decimal('99999999.99'))).toBe('99999999.99');
    expect(transformer.to(new Decimal('1e-7'))).toBe('0.0000001');
  });

  it('should round-trip a NUMERIC value unchanged', () => {
    expect(transformer.to(transformer.from('1540.00'))).toBe('1540');
    expect(transformer.from(transformer.to(new Decimal('1540'))!)?.equals('1540.00')).toBe(true);
  });

  it('should keep NULL as null (e.g. a REJECTED MARKET order without price)', () => {
    expect(transformer.from(null)).toBeNull();
    expect(transformer.to(null)).toBeNull();
    expect(transformer.to(undefined)).toBeUndefined();
  });
});
