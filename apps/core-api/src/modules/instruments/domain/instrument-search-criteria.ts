import { DomainError } from '../../../shared/domain/domain-error';

export const SEARCH_LIMIT_DEFAULT = 20;
export const SEARCH_LIMIT_MAX = 100;

export interface InstrumentSearchInput {
  q?: string | null;
  ticker?: string | null;
  name?: string | null;
  limit?: number | null;
  offset?: number | null;
}

const invalid = (message: string, field: string): DomainError =>
  new DomainError('VALIDATION_ERROR', message, { field });

/** Trimmed text, or undefined when absent/blank. */
function text(value: unknown, field: string): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw invalid(`${field} must be a string`, field);
  }
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

function integer(
  value: unknown,
  field: string,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === undefined || value === null) {
    return fallback;
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw invalid(`${field} must be an integer between ${min} and ${max}`, field);
  }
  return value;
}

/**
 * Validated instrument search (BR-12, A-11):
 * - `q` matches ticker OR name; `ticker` and `name` narrow the result (AND).
 * - At least one criterion; blank strings count as absent.
 * - The cash instrument (`MONEDA`) is never part of the result.
 * The BFF validates the same shape; this is the authoritative check.
 */
export class InstrumentSearchCriteria {
  private constructor(
    readonly q: string | undefined,
    readonly ticker: string | undefined,
    readonly name: string | undefined,
    readonly limit: number,
    readonly offset: number,
  ) {}

  static create(input: InstrumentSearchInput): InstrumentSearchCriteria {
    const q = text(input.q, 'q');
    const ticker = text(input.ticker, 'ticker');
    const name = text(input.name, 'name');
    if (q === undefined && ticker === undefined && name === undefined) {
      throw new DomainError('VALIDATION_ERROR', 'At least one of q, ticker or name is required', {
        fields: ['q', 'ticker', 'name'],
      });
    }
    const limit = integer(input.limit, 'limit', SEARCH_LIMIT_DEFAULT, 1, SEARCH_LIMIT_MAX);
    const offset = integer(input.offset, 'offset', 0, 0, Number.MAX_SAFE_INTEGER);
    return new InstrumentSearchCriteria(q, ticker, name, limit, offset);
  }

  /**
   * Upper-cased texts that rank a ticker first when equal to it ("exact ticker first"):
   * the free text `q` and the `ticker` filter.
   */
  exactTickerCandidates(): string[] {
    return [this.q, this.ticker]
      .filter((value): value is string => value !== undefined)
      .map((value) => value.toUpperCase());
  }
}
