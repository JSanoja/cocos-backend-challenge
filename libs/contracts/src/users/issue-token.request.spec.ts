// Nest loads reflect-metadata in the apps; a bare test must load it.
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { IssueTokenRequest } from './issue-token.request';

/** Same options the BFF ValidationPipe uses (coding-standards.md). */
const errorsOf = (body: Record<string, unknown>): string[] =>
  validateSync(plainToInstance(IssueTokenRequest, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  }).map((error) => error.property);

describe('IssueTokenRequest (ADR-007)', () => {
  it.each([
    ['an email', { email: 'juan@test.com' }],
    ['an account number', { accountNumber: '10004' }],
  ])('should accept %s alone', (_case, body) => {
    expect(errorsOf(body)).toEqual([]);
  });

  it.each([
    ['nothing', {}],
    ['a blank email', { email: '  ' }],
    ['both identifiers', { email: 'juan@test.com', accountNumber: '10004' }],
  ])('should require exactly one identifier when given %s', (_case, body) => {
    expect(errorsOf(body)).toContain('identifier');
  });

  it.each([
    ['email', { email: 'not-an-email' }],
    ['accountNumber', { accountNumber: '10-004' }],
  ])('should reject a malformed %s', (field, body) => {
    expect(errorsOf(body)).toEqual([field]);
  });

  it('should trim the identifier before validating it', () => {
    const dto = plainToInstance(IssueTokenRequest, { email: '  Juan@Test.com ' });

    expect(validateSync(dto)).toEqual([]);
    expect(dto.email).toBe('Juan@Test.com');
  });

  it('should reject a userId in the body (golden rule 4)', () => {
    expect(errorsOf({ email: 'juan@test.com', userId: 1 })).toEqual(['userId']);
  });
});
