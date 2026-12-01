import { Inject, Injectable } from '@nestjs/common';
import { DomainError } from '../../../shared/domain/domain-error';
import { INSTRUMENT_REPOSITORY, type InstrumentRepository } from '../../instruments/application';
import type { Order } from '../domain/order';
import type { OrderWithInstrument } from './list-orders.use-case';
import { ORDER_REPOSITORY, type OrderRepository } from './order.repository';

export interface CancelOrderCommand {
  userId: number;
  orderId: number;
}

/**
 * BR-11: only a NEW order of the user can be cancelled. The update is a single
 * conditional statement, so two concurrent cancels cannot both succeed (A-23: no user lock).
 */
@Injectable()
export class CancelOrderUseCase {
  constructor(
    @Inject(ORDER_REPOSITORY) private readonly orders: OrderRepository,
    @Inject(INSTRUMENT_REPOSITORY) private readonly instruments: InstrumentRepository,
  ) {}

  /** The cancelled order with its instrument, so the answer has the same shape as create/list. */
  async execute(command: CancelOrderCommand): Promise<OrderWithInstrument> {
    const order = await this.cancel(command);
    return { order, instrument: await this.instruments.findById(order.instrumentId) };
  }

  private async cancel({ userId, orderId }: CancelOrderCommand): Promise<Order> {
    if (!Number.isInteger(orderId) || orderId <= 0) {
      throw new DomainError('VALIDATION_ERROR', 'orderId must be a positive integer', {
        field: 'orderId',
      });
    }
    const cancelled = await this.orders.cancelIfNew(orderId, userId);
    if (cancelled !== null) {
      return cancelled;
    }

    const current = await this.orders.findByIdForUser(orderId, userId);
    if (current === null) {
      // Missing or someone else's: same answer, existence is not revealed (A-13).
      throw new DomainError('ORDER_NOT_FOUND', `Order ${orderId} not found`, { orderId });
    }
    throw new DomainError(
      'ORDER_NOT_CANCELLABLE',
      `Order ${orderId} is ${current.status}; only NEW orders can be cancelled`,
      { orderId, status: current.status },
    );
  }
}
