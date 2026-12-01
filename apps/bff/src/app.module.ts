import { type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { BASE_CONFIG_OPTIONS, createEnvValidator } from '@app/common';
import { AuthModule } from './auth/auth.module';
import { bffEnvSchema } from './config/env.validation';
import { CoreApiClientModule } from './core-api-client/core-api-client.module';
import { HealthController } from './health/health.controller';
import { InstrumentsModule } from './instruments/instruments.module';
import { OrdersModule } from './orders/orders.module';
import { PortfolioModule } from './portfolio/portfolio.module';
import { HttpExceptionFilter } from './http/http-exception.filter';
import { traceIdMiddleware } from './http/trace-id';
import { createValidationPipe } from './http/validation.pipe';

@Module({
  imports: [
    ConfigModule.forRoot({ ...BASE_CONFIG_OPTIONS, validate: createEnvValidator(bffEnvSchema) }),
    CoreApiClientModule,
    AuthModule,
    PortfolioModule,
    InstrumentsModule,
    OrdersModule,
  ],
  controllers: [HealthController],
  providers: [
    // Registered here (not in main.ts) so tests that build AppModule get the same pipeline.
    { provide: APP_PIPE, useFactory: createValidationPipe },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(traceIdMiddleware).forRoutes('*path');
  }
}
