import { Module } from '@nestjs/common';
import { CoreApiClientModule } from '../core-api-client/core-api-client.module';
import { OrdersController } from './orders.controller';

@Module({ imports: [CoreApiClientModule], controllers: [OrdersController] })
export class OrdersModule {}
