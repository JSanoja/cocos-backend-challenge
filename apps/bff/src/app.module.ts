import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BASE_CONFIG_OPTIONS, createEnvValidator } from '@app/common';
import { bffEnvSchema } from './config/env.validation';
import { CoreApiClientModule } from './core-api-client/core-api-client.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ ...BASE_CONFIG_OPTIONS, validate: createEnvValidator(bffEnvSchema) }),
    CoreApiClientModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
