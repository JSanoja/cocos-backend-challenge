import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Existing table `instruments` (verified against Neon in WU-02).
 * `type` holds `ACCIONES` | `MONEDA`; there is no CHECK constraint in the database,
 * so the value is narrowed when mapping to the domain (WU-03).
 */
@Entity({ name: 'instruments' })
export class InstrumentOrmEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'integer' })
  id: number;

  @Column({ name: 'ticker', type: 'varchar', length: 10, nullable: true })
  ticker: string | null;

  @Column({ name: 'name', type: 'varchar', length: 255, nullable: true })
  name: string | null;

  @Column({ name: 'type', type: 'varchar', length: 10, nullable: true })
  type: string | null;
}
