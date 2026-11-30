/**
 * Metadata the BFF adds to every RPC payload. `userId` is added only by patterns
 * that act on behalf of a user, always from the JWT `sub` (golden rule 4).
 */
export interface RpcMeta {
  traceId: string;
}

export interface AuthenticatedRpcMeta extends RpcMeta {
  userId: number;
}
