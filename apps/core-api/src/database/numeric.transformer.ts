import { Decimal } from 'decimal.js';
import type { ValueTransformer } from 'typeorm';

/**
 * Maps Postgres NUMERIC (which `pg` returns as a string, never a float) to `Decimal`
 * and back (golden rule 3). It never rounds: rounding is a presentation concern
 * (coding-standards.md), and input precision is validated before persisting.
 */
export class ColumnNumericTransformer implements ValueTransformer {
  to(value: Decimal | null | undefined): string | null | undefined {
    if (value === null || value === undefined) {
      return value;
    }
    return value.toFixed();
  }

  from(value: string | null): Decimal | null {
    return value === null ? null : new Decimal(value);
  }
}

/** Shared instance: the transformer is stateless. */
export const numericTransformer = new ColumnNumericTransformer();
