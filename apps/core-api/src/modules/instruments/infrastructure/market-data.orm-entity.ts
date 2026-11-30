import type { Decimal } from 'decimal.js';
import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { numericTransformer } from '../../../database/numeric.transformer';

/**
 * Existing table `marketdata` (verified against Neon in WU-02).
 * - The column is `date` (DATE), not `datetime` as the challenge text says (H-02).
 *   TypeORM hydrates DATE as a `YYYY-MM-DD` string: no timezone involved.
 * - No unique key on (instrumentid, date): "last price" = row with the max `date` (A-04).
 * - `open/high/low` can be NULL with a valid `close` (H-05).
 */
@Entity({ name: 'marketdata' })
export class MarketDataOrmEntity {
  @PrimaryGeneratedColumn({ name: 'id', type: 'integer' })
  id: number;

  @Column({ name: 'instrumentid', type: 'integer', nullable: true })
  instrumentId: number | null;

  @Column({
    name: 'high',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  high: Decimal | null;

  @Column({
    name: 'low',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  low: Decimal | null;

  @Column({
    name: 'open',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  open: Decimal | null;

  @Column({
    name: 'close',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  close: Decimal | null;

  @Column({
    name: 'previousclose',
    type: 'numeric',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: numericTransformer,
  })
  previousClose: Decimal | null;

  @Column({ name: 'date', type: 'date', nullable: true })
  date: string | null;
}
