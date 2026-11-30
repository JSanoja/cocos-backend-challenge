import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '../../../shared/domain/domain-error';
import { isOrderStatus, type OrderStatus } from '../../../shared/domain/order-vocabulary';
import {
  INSTRUMENT_REPOSITORY,
  type Instrument,
  type InstrumentRepository,
} from '../../instruments/application';
import type { Order } from '../domain/order';
import { ORDER_REPOSITORY, type OrderRepository } from './order.repository';

export interface ListOrdersQuery {
  userId: number;
  status?: unknown;
}

export interface OrderWithInstrument {
  order: Order;
  instrument: Instrument | null;
}

/** Q-11: the user's orders, newest first, optionally by status. */
@Injectable()
export class ListOrdersUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository,
    @Inject(INSTRUMENT_REPOSITORY) private readonly instruments: InstrumentRepository,
  ) {}

  async execute({ userId, status }: ListOrdersQuery): Promise<OrderWithInstrument[]> {
    let filter: OrderStatus | undefined;
    if (status !== undefined && status !== null) {
      if (!isOrderStatus(status)) {
        throw new DomainError(
          'VALIDATION_ERROR',
          'status must be one of NEW, FILLED, REJECTED, CANCELLED',
          {
            field: 'status',
          },
        );
      }
      filter = status;
    }
    const orders = await this.orders.listByUser(userId, filter);
    const instruments = await this.instruments.findByIds(orders.map((order) => order.instrumentId));
    const byId = new Map(instruments.map((instrument) => [instrument.id, instrument]));
    return orders.map((order) => ({ order, instrument: byId.get(order.instrumentId) ?? null }));
  }
}
