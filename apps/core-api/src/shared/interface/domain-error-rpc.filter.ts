import { Catch, Logger, type ArgumentsHost, type RpcExceptionFilter } from '@nestjs/common';
import { ERROR_CODES, type ErrorCode, type RpcErrorPayload } from '@app/contracts';
import { throwError, type Observable } from 'rxjs';
import { DomainError, type DomainErrorCode } from '../domain/domain-error';

/**
 * Domain code → contract code. Typed as a total Record: adding a DomainErrorCode
 * without a contract counterpart does not compile (ADR-015).
 */
export const DOMAIN_TO_CONTRACT_CODE: Record<DomainErrorCode, ErrorCode> = {
  VALIDATION_ERROR: ERROR_CODES.VALIDATION_ERROR,
  USER_NOT_FOUND: ERROR_CODES.USER_NOT_FOUND,
  INSTRUMENT_NOT_FOUND: ERROR_CODES.INSTRUMENT_NOT_FOUND,
  ORDER_NOT_FOUND: ERROR_CODES.ORDER_NOT_FOUND,
  ORDER_NOT_CANCELLABLE: ERROR_CODES.ORDER_NOT_CANCELLABLE,
};

export function toRpcErrorPayload(exception: unknown): RpcErrorPayload {
  if (exception instanceof DomainError) {
    return {
      code: DOMAIN_TO_CONTRACT_CODE[exception.code],
      message: exception.message,
      ...(exception.details !== undefined && { details: exception.details }),
    };
  }
  // Anything else is a bug or an infrastructure failure: no internals cross the boundary.
  return { code: ERROR_CODES.INTERNAL_ERROR, message: 'Internal error' };
}

/**
 * Global core-api filter: every RPC error leaves as `{ code, message, details? }`
 * (architecture.md "Errores cruzando el límite"). Without it, Nest would answer
 * `{ status: 'error', message: 'Internal server error' }` and the code would be lost.
 */
@Catch()
export class DomainErrorRpcFilter implements RpcExceptionFilter<unknown> {
  private readonly logger = new Logger('RpcError');

  catch(exception: unknown, host: ArgumentsHost): Observable<never> {
    const payload = toRpcErrorPayload(exception);
    const rpc = host.switchToRpc();
    const data: unknown = rpc.getData();
    const traceId =
      typeof data === 'object' && data !== null && 'traceId' in data ? String(data.traceId) : '-';
    const context = rpc.getContext<{ getPattern?: () => string } | undefined>();
    const pattern = context?.getPattern?.() ?? '-';

    if (payload.code === ERROR_CODES.INTERNAL_ERROR) {
      // Stack for us, never for the caller. The payload is not logged (it may carry user data).
      const stack = exception instanceof Error ? exception.stack : String(exception);
      this.logger.error(`pattern=${pattern} traceId=${traceId} unexpected error`, stack);
    } else {
      this.logger.warn(`pattern=${pattern} traceId=${traceId} code=${payload.code}`);
    }
    return throwError(() => payload);
  }
}
