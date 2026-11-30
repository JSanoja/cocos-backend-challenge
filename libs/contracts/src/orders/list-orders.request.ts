import { IsIn, IsOptional } from 'class-validator';
import type { AuthenticatedRpcMeta } from '../rpc';
import { ORDER_STATUSES, type OrderStatusDto } from './order-vocabulary';

/** GET /orders?status= (Q-11). */
export class ListOrdersRequest {
  @IsOptional()
  @IsIn(ORDER_STATUSES)
  status?: OrderStatusDto;
}

export type ListOrdersRpc = AuthenticatedRpcMeta & Pick<ListOrdersRequest, 'status'>;
