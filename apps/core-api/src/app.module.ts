import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BASE_CONFIG_OPTIONS, createEnvValidator } from '@app/common';
import { coreApiEnvSchema } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';
import { InstrumentsModule } from './modules/instruments/instruments.module';
import { OrdersModule } from './modules/orders/orders.module';
import { PortfolioModule } from './modules/portfolio/portfolio.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      ...BASE_CONFIG_OPTIONS,
      validate: createEnvValidator(coreApiEnvSchema),
    }),
    DatabaseModule,
    InstrumentsModule,
    OrdersModule,
    PortfolioModule,
    UsersModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
