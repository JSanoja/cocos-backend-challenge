/**
 * Why the market rejected a valid order. A REJECTED order is a business result
 * (201), not an error (golden rule 11). Returned to the caller, not persisted (A-08).
 */
export type RejectionReason =
  'NO_MARKET_PRICE' | 'AMOUNT_TOO_LOW' | 'INSUFFICIENT_FUNDS' | 'INSUFFICIENT_SHARES';
