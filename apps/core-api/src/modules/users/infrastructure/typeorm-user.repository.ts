import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { UserRepository } from '../application/user.repository';
import type { User } from '../domain/user';
import { UserOrmEntity } from './user.orm-entity';

@Injectable()
export class TypeOrmUserRepository implements UserRepository {
  constructor(
    @InjectRepository(UserOrmEntity)
    private readonly users: Repository<UserOrmEntity>,
  ) {}

  async findById(id: number): Promise<User | null> {
    const row = await this.users.findOneBy({ id });
    return row === null ? null : { id: row.id, email: row.email, accountNumber: row.accountNumber };
  }
}
