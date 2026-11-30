import type { Decimal } from 'decimal.js';
import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numericTransformer } from '../../../database/numeric.transformer';

/**
 * Existing table `orders` (verified against Neon in WU-02).
 * - `type` (MARKET | LIMIT), `side` (BUY | SELL | CASH_IN | CASH_OUT) and
 *   `status` (NEW | FILLED | REJECTED | CANCELLED) have no CHECK constraint:
 *   they are narrowed when mapping to the domain (WU-04).
 * - `price` is NULL for a MARKET order rejected for lack of market price (A-05).
 * - `datetime` is TIMESTAMP WITHOUT TIME ZONE holding UTC wall time (A-10, ADR-014).
 * - No relations declared on purpose: joins are explicit in the repositories.
 */
@Entity({ name: 'orders' })
export class OrderOrmEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'integer' })
  id: number;

  @Column({ name: 'instrumentid', type: 'integer', nullable: true })
  instrumentId: number | null;

  @Column({ name: 'userid', type: 'integer', nullable: true })
  userId: number | null;

  @Column({ name: 'size', type: 'integer', nullable: true })
  size: number | null;

  @Column({
    name: 'price',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  price: Decimal | null;

  @Column({ name: 'type', type: 'varchar', length: 10, nullable: true })
  type: string | null;

  @Column({ name: 'side', type: 'varchar', length: 10, nullable: true })
  side: string | null;

  @Column({ name: 'status', type: 'varchar', length: 20, nullable: true })
  status: string | null;

  @Column({ name: 'datetime', type: 'timestamp without time zone', nullable: true })
  datetime: Date | null;
}
