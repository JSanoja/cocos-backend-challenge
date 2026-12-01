import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '../../../shared/domain/domain-error';
import type { User } from '../domain/user';
import { USER_REPOSITORY, type UserRepository } from './user.repository';

export interface UserIdentifier {
  email?: string;
  accountNumber?: string;
}

const present = (value: string | undefined): value is string =>
  typeof value === 'string' && value.trim() !== '';

/**
 * Resolves the user behind POST /auth/token (ADR-007): exactly one identifier. The BFF
 * validates the shape too; this guards the RPC boundary (defense in depth).
 */
@Injectable()
export class FindUserByIdentifierUseCase {
  constructor(@Inject(USER_REPOSITORY) private readonly users: UserRepository) {}

  async execute({ email, accountNumber }: UserIdentifier): Promise<User> {
    if (present(email) === present(accountNumber)) {
      throw new DomainError('VALIDATION_ERROR', 'exactly one of email, accountNumber is required', {
        field: 'identifier',
      });
    }
    const user = present(email)
      ? await this.users.findByEmail(email)
      : await this.users.findByAccountNumber(accountNumber as string);
    if (user === null) {
      // No echo of the identifier: it is personal data (coding-standards.md, logs).
      throw new DomainError('USER_NOT_FOUND', 'User not found');
    }
    return user;
  }
}
