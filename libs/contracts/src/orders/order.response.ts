import type {
  OrderSideDto,
  OrderStatusDto,
  OrderTypeDto,
  RejectionReasonDto,
} from './order-vocabulary';

export interface OrderDto {
  id: number;
  instrumentId: number;
  /** null only if the instrument row disappeared. */
  ticker: string | null;
  side: OrderSideDto;
  type: OrderTypeDto;
  status: OrderStatusDto;
  size: number;
  /** 2 decimals; null for a MARKET order rejected for lack of market price. */
  price: string | null;
  /** ISO 8601, UTC. */
  datetime: string;
}

export interface CreateOrderResponse {
  order: OrderDto;
  /** Present only when `order.status === 'REJECTED'` (not persisted, A-08). */
  rejectionReason?: RejectionReasonDto;
}

export interface CancelOrderResponse {
  order: OrderDto;
}

export interface ListOrdersResponse {
  items: OrderDto[];
}
