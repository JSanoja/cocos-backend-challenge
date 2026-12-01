import { InMemoryUserRepository } from '../../../../test/fakes/in-memory-user.repository';
import { SEED_USERS } from '../../../../test/fixtures/users';
import { DomainError } from '../../../shared/domain/domain-error';
import { FindUserByIdentifierUseCase } from './find-user-by-identifier.use-case';

describe('FindUserByIdentifierUseCase (POST /auth/token, ADR-007)', () => {
  const useCase = new FindUserByIdentifierUseCase(new InMemoryUserRepository(SEED_USERS));

  it('should find a user by email', async () => {
    expect(await useCase.execute({ email: 'juan@test.com' })).toMatchObject({
      id: 4,
      accountNumber: '10004',
    });
  });

  it('should match the email ignoring case and surrounding spaces (A-27)', async () => {
    expect(await useCase.execute({ email: '  Juan@Test.COM ' })).toMatchObject({ id: 4 });
  });

  it('should find a user by account number', async () => {
    expect(await useCase.execute({ accountNumber: '10001' })).toMatchObject({ id: 1 });
  });

  it.each([
    ['an unknown email', { email: 'nobody@test.com' }],
    ['an unknown account number', { accountNumber: '99999' }],
  ])('should fail with USER_NOT_FOUND for %s', async (_case, identifier) => {
    await expect(useCase.execute(identifier)).rejects.toMatchObject({
      constructor: DomainError,
      code: 'USER_NOT_FOUND',
    });
  });

  it.each([
    ['no identifier', {}],
    ['a blank identifier', { email: ' ' }],
    ['both identifiers', { email: 'juan@test.com', accountNumber: '10004' }],
  ])('should reject %s', async (_case, identifier) => {
    await expect(useCase.execute(identifier)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      details: { field: 'identifier' },
    });
  });
});
