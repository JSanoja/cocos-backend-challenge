import { Logger, Module, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { CoreApiEnv } from '../config/env.validation';
import { buildTypeOrmOptions, DB_POOL_MAX } from './typeorm.config';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<CoreApiEnv, true>) =>
        buildTypeOrmOptions({
          DATABASE_URL: config.get('DATABASE_URL', { infer: true }),
          DB_SSL: config.get('DB_SSL', { infer: true }),
        }),
    }),
  ],
})
export class DatabaseModule implements OnApplicationBootstrap {
  private readonly logger = new Logger('Database');

  constructor(private readonly dataSource: DataSource) {}

  onApplicationBootstrap(): void {
    // TypeOrmModule already failed the bootstrap if every retry failed; this is a guard.
    if (!this.dataSource.isInitialized) {
      throw new Error('Database connection is not initialized');
    }
    // Never log the URL: only that the pool is up and how it is sized.
    this.logger.log(`DB connected (postgres, pool max ${DB_POOL_MAX}, synchronize off)`);
  }
}
