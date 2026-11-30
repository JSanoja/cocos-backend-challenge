import { Decimal } from 'decimal.js';
import { toFixed2, toFixed2OrNull } from './decimal-format';

describe('toFixed2', () => {
  it('should always print two decimals', () => {
    expect(toFixed2(new Decimal('37034'))).toBe('37034.00');
  });

  it('should round half up, away from zero, as people expect money to round', () => {
    expect(toFixed2(new Decimal('0.445'))).toBe('0.45');
    expect(toFixed2(new Decimal('-0.445'))).toBe('-0.45');
  });

  it('should keep null as null', () => {
    expect(toFixed2OrNull(null)).toBeNull();
  });
});
