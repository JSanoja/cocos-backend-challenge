import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BASE_CONFIG_OPTIONS, createEnvValidator } from '@app/common';
import { coreApiEnvSchema } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      ...BASE_CONFIG_OPTIONS,
      validate: createEnvValidator(coreApiEnvSchema),
    }),
    DatabaseModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
