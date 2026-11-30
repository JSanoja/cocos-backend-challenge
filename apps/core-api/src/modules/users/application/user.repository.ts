import type { User } from '../domain/user';

/** Port: read access to `users` (the challenge never writes users). */
export interface UserRepository {
  findById(id: number): Promise<User | null>;
}

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
