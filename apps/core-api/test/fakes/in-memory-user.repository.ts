import type { UserRepository } from '../../src/modules/users/application/user.repository';
import type { User } from '../../src/modules/users/domain/user';

export class InMemoryUserRepository implements UserRepository {
  constructor(private readonly users: User[] = []) {}

  findById(id: number): Promise<User | null> {
    return Promise.resolve(this.users.find((user) => user.id === id) ?? null);
  }

  findByEmail(email: string): Promise<User | null> {
    const wanted = email.trim().toLowerCase();
    return Promise.resolve(
      this.users.find((user) => user.email?.trim().toLowerCase() === wanted) ?? null,
    );
  }

  findByAccountNumber(accountNumber: string): Promise<User | null> {
    return Promise.resolve(
      this.users.find((user) => user.accountNumber === accountNumber.trim()) ?? null,
    );
  }
}
