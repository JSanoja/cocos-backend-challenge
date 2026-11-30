import { DomainError } from '../../../shared/domain/domain-error';
import { InstrumentSearchCriteria } from './instrument-search-criteria';

const validationErrorOf = (run: () => unknown): DomainError => {
  try {
    run();
  } catch (error) {
    if (error instanceof DomainError) return error;
  }
  throw new Error('expected a DomainError');
};

describe('InstrumentSearchCriteria', () => {
  it('should trim the criteria and apply the default page (limit 20, offset 0)', () => {
    const criteria = InstrumentSearchCriteria.create({ q: '  pampa  ' });

    expect(criteria).toMatchObject({
      q: 'pampa',
      ticker: undefined,
      name: undefined,
      limit: 20,
      offset: 0,
    });
  });

  it.each([
    ['no criteria at all', {}],
    ['only blank criteria', { q: '   ', ticker: '', name: null }],
  ])('should reject a search with %s', (_case, input) => {
    const error = validationErrorOf(() => InstrumentSearchCriteria.create(input));

    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.message).toMatch(/at least one of q, ticker or name/i);
  });

  it.each([
    ['a limit of 0', { limit: 0 }, 'limit'],
    ['a limit above 100', { limit: 101 }, 'limit'],
    ['a fractional limit', { limit: 2.5 }, 'limit'],
    ['a negative offset', { offset: -1 }, 'offset'],
  ])('should reject %s', (_case, page, field) => {
    const error = validationErrorOf(() => InstrumentSearchCriteria.create({ q: 'pa', ...page }));

    expect(error).toMatchObject({ code: 'VALIDATION_ERROR', details: { field } });
  });

  it('should reject a criterion that is not a string (untyped RPC payload)', () => {
    const error = validationErrorOf(() =>
      InstrumentSearchCriteria.create({ q: 42 as unknown as string }),
    );

    expect(error).toMatchObject({ code: 'VALIDATION_ERROR', details: { field: 'q' } });
  });

  it('should rank as exact ticker both the free text and the ticker filter, upper-cased', () => {
    const criteria = InstrumentSearchCriteria.create({ q: 'irsa', ticker: 'Ircp' });

    expect(criteria.exactTickerCandidates()).toEqual(['IRSA', 'IRCP']);
  });
});
