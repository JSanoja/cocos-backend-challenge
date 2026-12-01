/**
 * Error codes that cross the BFF <-> core-api boundary.
 * The BFF maps each code to an HTTP status (see .claude/rules/coding-standards.md).
 */
export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  USER_NOT_FOUND: 'USER_NOT_FOUND',
  INSTRUMENT_NOT_FOUND: 'INSTRUMENT_NOT_FOUND',
  ORDER_NOT_FOUND: 'ORDER_NOT_FOUND',
  ORDER_NOT_CANCELLABLE: 'ORDER_NOT_CANCELLABLE',
  /** Unknown HTTP route (BFF only). */
  NOT_FOUND: 'NOT_FOUND',
  CORE_TIMEOUT: 'CORE_TIMEOUT',
  CORE_UNAVAILABLE: 'CORE_UNAVAILABLE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

/** Shape of every error emitted by core-api over RPC. */
export interface RpcErrorPayload {
  code: ErrorCode;
  message: string;
  details?: unknown;
}
