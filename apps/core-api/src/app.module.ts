import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BASE_CONFIG_OPTIONS, createEnvValidator } from '@app/common';
import { coreApiEnvSchema } from './config/env.validation';
import { HealthController } from './health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ ...BASE_CONFIG_OPTIONS, validate: createEnvValidator(coreApiEnvSchema) }),
  ],
  controllers: [HealthController],
})
export class AppModule {}
