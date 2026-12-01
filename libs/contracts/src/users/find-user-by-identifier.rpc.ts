import type { RpcMeta } from '../rpc';

/** `users.findByIdentifier` (used only by POST /auth/token): no `userId` yet, it is the answer. */
export type FindUserByIdentifierRpc = RpcMeta & {
  email?: string;
  accountNumber?: string;
};

/** What the BFF puts in the token. The email never leaves core-api. */
export interface UserIdentityResponse {
  userId: number;
  accountNumber: string | null;
}
