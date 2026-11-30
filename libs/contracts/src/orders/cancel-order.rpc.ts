import type { AuthenticatedRpcMeta } from '../rpc';

/** PATCH /orders/:id/cancel → `orders.cancel`. */
export type CancelOrderRpc = AuthenticatedRpcMeta & { orderId: number };
