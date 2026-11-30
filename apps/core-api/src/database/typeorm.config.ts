import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import type { PostgresDataSourceOptions } from 'typeorm/driver/postgres/PostgresDataSourceOptions';
import type { CoreApiEnv } from '../config/env.validation';
import { InstrumentOrmEntity } from '../modules/instruments/infrastructure/instrument.orm-entity';
import { MarketDataOrmEntity } from '../modules/instruments/infrastructure/market-data.orm-entity';
import { OrderOrmEntity } from '../modules/orders/infrastructure/order.orm-entity';
import { UserOrmEntity } from '../modules/users/infrastructure/user.orm-entity';

/** Every table core-api maps. Listed explicitly: no glob, no autoload surprises. */
export const ORM_ENTITIES = [
  UserOrmEntity,
  InstrumentOrmEntity,
  OrderOrmEntity,
  MarketDataOrmEntity,
];

/** Small pool: Neon free tier + pooled endpoint (ADR-005). */
export const DB_POOL_MAX = 5;

export type CoreApiTypeOrmOptions = PostgresDataSourceOptions &
  Pick<TypeOrmModuleOptions, 'retryAttempts' | 'retryDelay' | 'verboseRetryLog'>;

/**
 * TypeORM options for the existing Cocos database (ADR-004, ADR-005, golden rule 9).
 * Pure function so the safety settings are unit-tested.
 */
export function buildTypeOrmOptions(
  env: Pick<CoreApiEnv, 'DATABASE_URL' | 'DB_SSL'>,
): CoreApiTypeOrmOptions {
  return {
    type: 'postgres',
    url: env.DATABASE_URL,
    // Neon has valid public certificates; `rejectUnauthorized: false` only avoids
    // local CA-bundle differences. Production: true + explicit CA (ADR-005).
    ssl: env.DB_SSL ? { rejectUnauthorized: false } : false,
    entities: ORM_ENTITIES,

    // The schema belongs to Cocos: TypeORM must never change it.
    synchronize: false,
    migrationsRun: false,
    migrations: [],
    dropSchema: false,

    // 'query' would log bound parameters; only problems are logged.
    logging: ['error', 'warn'],

    extra: {
      max: DB_POOL_MAX,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    },

    // Neon cold start: the first connection can take a few seconds.
    retryAttempts: 5,
    retryDelay: 3_000,
    // Retry messages would include the driver error text (host, user).
    verboseRetryLog: false,
  };
}
