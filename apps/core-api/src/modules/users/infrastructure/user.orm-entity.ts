import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Existing table `users` (verified against Neon in WU-02).
 * Unquoted identifiers in the original DDL are stored lowercase: `accountnumber`.
 */
@Entity({ name: 'users' })
export class UserOrmEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'integer' })
  id: number;

  @Column({ name: 'email', type: 'varchar', length: 255, nullable: true })
  email: string | null;

  @Column({ name: 'accountnumber', type: 'varchar', length: 20, nullable: true })
  accountNumber: string | null;
}
