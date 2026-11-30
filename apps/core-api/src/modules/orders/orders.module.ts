import { Module } from '@nestjs/common';
import { getRepositoryToken, TypeOrmModule } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { CLOCK } from '../../shared/application/clock';
import { SystemClock } from '../../shared/infrastructure/system-clock';
import { InstrumentsModule } from '../instruments/instruments.module';
import { CancelOrderUseCase } from './application/cancel-order.use-case';
import { CreateOrderUseCase } from './application/create-order.use-case';
import { ListOrdersUseCase } from './application/list-orders.use-case';
import { ORDER_REPOSITORY } from './application/order.repository';
import { UNIT_OF_WORK } from './application/unit-of-work';
import { OrderOrmEntity } from './infrastructure/order.orm-entity';
import { TypeOrmOrderRepository } from './infrastructure/typeorm-order.repository';
import { TypeOrmUnitOfWork } from './infrastructure/typeorm-unit-of-work';
import { OrdersController } from './interface/orders.controller';

@Module({
  // InstrumentsModule exports only its ports (INSTRUMENT_REPOSITORY, MARKET_PRICE_READER).
  imports: [TypeOrmModule.forFeature([OrderOrmEntity]), InstrumentsModule],
  controllers: [OrdersController],
  providers: [
    CreateOrderUseCase,
    CancelOrderUseCase,
    ListOrdersUseCase,
    {
      provide: ORDER_REPOSITORY,
      inject: [getRepositoryToken(OrderOrmEntity)],
      useFactory: (orders: Repository<OrderOrmEntity>) => new TypeOrmOrderRepository(orders),
    },
    { provide: UNIT_OF_WORK, useClass: TypeOrmUnitOfWork },
    { provide: CLOCK, useClass: SystemClock },
  ],
  // Portfolio reads orders through the port (orders/application/index.ts), never the ORM.
  exports: [ORDER_REPOSITORY],
})
export class OrdersModule {}
