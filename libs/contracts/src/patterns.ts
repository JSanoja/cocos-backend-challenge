/**
 * Message patterns shared by the BFF (client) and core-api (server).
 * This is the ONLY place where pattern strings are defined.
 */
export const PATTERNS = {
  HEALTH: {
    PING: 'health.ping',
  },
  USERS: {
    FIND_BY_IDENTIFIER: 'users.findByIdentifier',
  },
  INSTRUMENTS: {
    SEARCH: 'instruments.search',
  },
  ORDERS: {
    CREATE: 'orders.create',
    CANCEL: 'orders.cancel',
    LIST: 'orders.list',
  },
  PORTFOLIO: {
    GET: 'portfolio.get',
  },
} as const;
