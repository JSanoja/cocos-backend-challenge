import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { UserRepository } from '../application/user.repository';
import type { User } from '../domain/user';
import { UserOrmEntity } from './user.orm-entity';

const toUser = (row: UserOrmEntity): User => ({
  id: row.id,
  email: row.email,
  accountNumber: row.accountNumber,
});

/**
 * `users` has no UNIQUE constraint (ADR-008): if a duplicate ever appears, the lowest
 * id wins so the answer is deterministic.
 */
@Injectable()
export class TypeOrmUserRepository implements UserRepository {
  constructor(
    @InjectRepository(UserOrmEntity)
    private readonly users: Repository<UserOrmEntity>,
  ) {}

  async findById(id: number): Promise<User | null> {
    const row = await this.users.findOneBy({ id });
    return row === null ? null : toUser(row);
  }

  async findByEmail(email: string): Promise<User | null> {
    const row = await this.users
      .createQueryBuilder('u')
      .where('LOWER(TRIM(u.email)) = :email', { email: email.trim().toLowerCase() })
      .orderBy('u.id', 'ASC')
      .getOne();
    return row === null ? null : toUser(row);
  }

  async findByAccountNumber(accountNumber: string): Promise<User | null> {
    const row = await this.users.findOne({
      where: { accountNumber: accountNumber.trim() },
      order: { id: 'ASC' },
    });
    return row === null ? null : toUser(row);
  }
}
