// Nest loads reflect-metadata in the apps; a bare test must load it for @Type().
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { SearchInstrumentsRequest } from './search-instruments.request';

/** Same options the BFF ValidationPipe uses (coding-standards.md). */
const validate = (query: Record<string, unknown>) => {
  const dto = plainToInstance(SearchInstrumentsRequest, query);
  const errors = validateSync(dto, { whitelist: true, forbidNonWhitelisted: true });
  return { dto, errors: errors.map((e) => e.property) };
};

describe('SearchInstrumentsRequest', () => {
  it('should accept a query string search and coerce the page numbers', () => {
    const { dto, errors } = validate({ q: 'pampa', limit: '5', offset: '10' });

    expect(errors).toEqual([]);
    expect(dto).toMatchObject({ q: 'pampa', limit: 5, offset: 10 });
  });

  it('should default the page to limit 20 and offset 0', () => {
    expect(validate({ ticker: 'PAMP' }).dto).toMatchObject({ limit: 20, offset: 0 });
  });

  it.each([
    ['no criteria', { limit: '5' }],
    ['only blank criteria', { q: '  ', name: '' }],
  ])('should reject a search with %s', (_case, query) => {
    expect(validate(query).errors).toEqual(['criteria']);
  });

  it.each([
    ['limit', { q: 'pa', limit: '101' }],
    ['limit', { q: 'pa', limit: 'abc' }],
    ['offset', { q: 'pa', offset: '-1' }],
    ['ticker', { ticker: 'TOO-LONG-TICKER' }],
  ])('should reject an invalid %s', (field, query) => {
    expect(validate(query).errors).toEqual([field]);
  });

  it('should reject unknown query parameters, including userId (golden rule 4)', () => {
    expect(validate({ q: 'pa', userId: '2' }).errors).toEqual(['userId']);
  });
});
