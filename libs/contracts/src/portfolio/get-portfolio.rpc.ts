import type { AuthenticatedRpcMeta } from '../rpc';

/** GET /portfolio → `portfolio.get`. No request fields: the user comes from the JWT `sub`. */
export type GetPortfolioRpc = AuthenticatedRpcMeta;
