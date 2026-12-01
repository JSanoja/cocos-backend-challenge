import { TimeoutError } from 'rxjs';
// Only the error vocabulary: the contracts barrel would load decorated DTOs (reflect-metadata).
import { ERROR_CODES, type ErrorCode, type RpcErrorPayload } from '@app/contracts/errors';

/** HTTP status of every contract code (coding-standards.md). Total: a new code must be mapped. */
export const HTTP_STATUS_BY_CODE: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  USER_NOT_FOUND: 404,
  INSTRUMENT_NOT_FOUND: 404,
  ORDER_NOT_FOUND: 404,
  NOT_FOUND: 404,
  ORDER_NOT_CANCELLABLE: 409,
  INTERNAL_ERROR: 500,
  CORE_UNAVAILABLE: 503,
  CORE_TIMEOUT: 504,
};

/** Socket errors that mean "core-api is not reachable" (→ 503, not 500). */
const CONNECTION_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'EPIPE',
  'EHOSTUNREACH',
  'ENOTFOUND',
  'ETIMEDOUT',
]);

const CONTRACT_CODES = new Set<string>(Object.values(ERROR_CODES));

export function isRpcErrorPayload(error: unknown): error is RpcErrorPayload {
  if (typeof error !== 'object' || error === null) return false;
  const { code, message } = error as Record<string, unknown>;
  return typeof code === 'string' && CONTRACT_CODES.has(code) && typeof message === 'string';
}

/**
 * Classifies whatever a `ClientProxy.send` threw into a contract error:
 * - `{ code, message, details? }` from core-api's RPC filter → kept as is;
 * - rxjs `TimeoutError` → CORE_TIMEOUT; socket errors → CORE_UNAVAILABLE;
 * - anything else → INTERNAL_ERROR with a generic message (no internals to the client).
 */
export function toCoreApiError(error: unknown): RpcErrorPayload {
  if (isRpcErrorPayload(error)) {
    return {
      code: error.code,
      message: error.message,
      ...(error.details === undefined ? {} : { details: error.details }),
    };
  }
  if (error instanceof TimeoutError) {
    return { code: ERROR_CODES.CORE_TIMEOUT, message: 'core-api did not answer in time' };
  }
  const socketCode =
    typeof error === 'object' && error !== null ? (error as { code?: unknown }).code : undefined;
  if (typeof socketCode === 'string' && CONNECTION_ERROR_CODES.has(socketCode)) {
    return { code: ERROR_CODES.CORE_UNAVAILABLE, message: 'core-api is unavailable' };
  }
  return { code: ERROR_CODES.INTERNAL_ERROR, message: 'Internal server error' };
}
