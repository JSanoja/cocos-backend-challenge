import type { UserRepository } from '../../src/modules/users/application/user.repository';
import type { User } from '../../src/modules/users/domain/user';

export class InMemoryUserRepository implements UserRepository {
  constructor(private readonly users: User[] = []) {}

  findById(id: number): Promise<User | null> {
    return Promise.resolve(this.users.find((user) => user.id === id) ?? null);
  }
}
