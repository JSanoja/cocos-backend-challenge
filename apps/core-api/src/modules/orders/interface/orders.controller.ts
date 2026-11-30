import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PATTERNS } from '@app/contracts';
import type {
  CancelOrderResponse,
  CancelOrderRpc,
  CreateOrderResponse,
  CreateOrderRpc,
  ListOrdersResponse,
  ListOrdersRpc,
} from '@app/contracts';
import { CancelOrderUseCase } from '../application/cancel-order.use-case';
import { CreateOrderUseCase } from '../application/create-order.use-case';
import { ListOrdersUseCase } from '../application/list-orders.use-case';
import { presentCreatedOrder, presentOrder } from './order.presenter';

@Controller()
export class OrdersController {
  private readonly logger = new Logger('Orders');

  constructor(
    private readonly createOrder: CreateOrderUseCase,
    private readonly cancelOrder: CancelOrderUseCase,
    private readonly listOrders: ListOrdersUseCase,
  ) {}

  @MessagePattern(PATTERNS.ORDERS.CREATE)
  async create(@Payload() payload: CreateOrderRpc): Promise<CreateOrderResponse> {
    const result = await this.createOrder.execute({
      userId: payload.userId,
      instrumentId: payload.instrumentId,
      side: payload.side,
      type: payload.type,
      size: payload.size,
      amount: payload.amount,
      price: payload.price,
    });
    const { order } = result;
    this.logger.log(
      `${PATTERNS.ORDERS.CREATE} traceId=${payload.traceId} userId=${order.userId} orderId=${order.id} ` +
        `status=${order.status}${result.rejectionReason ? ` reason=${result.rejectionReason}` : ''}`,
    );
    return presentCreatedOrder(result);
  }

  @MessagePattern(PATTERNS.ORDERS.CANCEL)
  async cancel(@Payload() payload: CancelOrderRpc): Promise<CancelOrderResponse> {
    const order = await this.cancelOrder.execute({
      userId: payload.userId,
      orderId: payload.orderId,
    });
    this.logger.log(
      `${PATTERNS.ORDERS.CANCEL} traceId=${payload.traceId} userId=${order.userId} orderId=${order.id} status=${order.status}`,
    );
    // Ticker is not needed to confirm a cancellation; the list endpoint has it.
    return { order: presentOrder(order, null) };
  }

  @MessagePattern(PATTERNS.ORDERS.LIST)
  async list(@Payload() payload: ListOrdersRpc): Promise<ListOrdersResponse> {
    const orders = await this.listOrders.execute({
      userId: payload.userId,
      status: payload.status,
    });
    return {
      items: orders.map(({ order, instrument }) => presentOrder(order, instrument?.ticker ?? null)),
    };
  }
}
