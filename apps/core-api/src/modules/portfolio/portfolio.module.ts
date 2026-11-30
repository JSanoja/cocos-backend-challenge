import { Module } from '@nestjs/common';
import { InstrumentsModule } from '../instruments/instruments.module';
import { OrdersModule } from '../orders/orders.module';
import { UsersModule } from '../users/users.module';
import { GetPortfolioUseCase } from './application/get-portfolio.use-case';
import { PortfolioController } from './interface/portfolio.controller';

/** No persistence of its own: reads users, orders and prices through their ports. */
@Module({
  imports: [UsersModule, OrdersModule, InstrumentsModule],
  controllers: [PortfolioController],
  providers: [GetPortfolioUseCase],
})
export class PortfolioModule {}
