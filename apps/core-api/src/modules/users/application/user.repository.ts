import type { User } from '../domain/user';

/** Port: read access to `users` (the challenge never writes users). */
export interface UserRepository {
  findById(id: number): Promise<User | null>;
  /** Case-insensitive match on a trimmed email (A-27). */
  findByEmail(email: string): Promise<User | null>;
  findByAccountNumber(accountNumber: string): Promise<User | null>;
}

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
