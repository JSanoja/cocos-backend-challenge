import type { CreateOrderResponse, OrderDto, RejectionReasonDto } from '@app/contracts';
import { toFixed2OrNull } from '../../../shared/interface/decimal-format';
import type { CreateOrderResult } from '../application/create-order.use-case';
import type { Order } from '../domain/order';
import type { RejectionReason } from '../domain/rejection-reason';

/** Domain reason → contract reason. Total Record: a new reason without a contract does not compile. */
const REJECTION_REASON_DTO: Record<RejectionReason, RejectionReasonDto> = {
  NO_MARKET_PRICE: 'NO_MARKET_PRICE',
  AMOUNT_TOO_LOW: 'AMOUNT_TOO_LOW',
  INSUFFICIENT_FUNDS: 'INSUFFICIENT_FUNDS',
  INSUFFICIENT_SHARES: 'INSUFFICIENT_SHARES',
};

export function presentOrder(order: Order, ticker: string | null): OrderDto {
  return {
    id: order.id,
    instrumentId: order.instrumentId,
    ticker,
    side: order.side,
    type: order.type,
    status: order.status,
    size: order.size,
    price: toFixed2OrNull(order.price),
    datetime: order.datetime.toISOString(),
  };
}

export function presentCreatedOrder(result: CreateOrderResult): CreateOrderResponse {
  return {
    order: presentOrder(result.order, result.instrument.ticker),
    ...(result.rejectionReason !== null && {
      rejectionReason: REJECTION_REASON_DTO[result.rejectionReason],
    }),
  };
}
