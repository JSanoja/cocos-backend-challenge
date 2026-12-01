import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ERROR_CODES, type ErrorCode } from '@app/contracts';
import { ApiException } from './api.exception';
import { traceIdOf } from './trace-id';

/** Body of every HTTP error (coding-standards.md). */
export interface HttpErrorBody {
  statusCode: number;
  code: ErrorCode;
  message: string;
  details?: unknown;
  traceId: string;
}

/** Contract code for an HttpException thrown without one (Nest built-ins, unknown routes). */
export function codeForStatus(status: number): ErrorCode {
  switch (status as HttpStatus) {
    case HttpStatus.UNAUTHORIZED:
    case HttpStatus.FORBIDDEN:
      return ERROR_CODES.UNAUTHORIZED;
    case HttpStatus.NOT_FOUND:
      return ERROR_CODES.NOT_FOUND;
    case HttpStatus.SERVICE_UNAVAILABLE:
      return ERROR_CODES.CORE_UNAVAILABLE;
    case HttpStatus.GATEWAY_TIMEOUT:
      return ERROR_CODES.CORE_TIMEOUT;
    default:
      return status >= 500 ? ERROR_CODES.INTERNAL_ERROR : ERROR_CODES.VALIDATION_ERROR;
  }
}

/**
 * Renders every error as `{ statusCode, code, message, details?, traceId }`.
 * Unexpected errors become a 500 without internals; their stack is logged with the
 * traceId (never headers: they carry the token). WU-07 adds the RPC error mapping.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpError');

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const traceId = traceIdOf(req);
    const body = this.toBody(exception, traceId);

    if (body.statusCode >= 500) {
      this.logger.error(
        `${req.method} ${req.path} traceId=${traceId} status=${body.statusCode} code=${body.code}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      this.logger.warn(
        `${req.method} ${req.path} traceId=${traceId} status=${body.statusCode} code=${body.code}`,
      );
    }
    res.status(body.statusCode).json(body);
  }

  private toBody(exception: unknown, traceId: string): HttpErrorBody {
    if (exception instanceof ApiException) {
      const status = exception.getStatus();
      return {
        statusCode: status,
        code: exception.code,
        message: exception.message,
        ...(exception.details === undefined ? {} : { details: exception.details }),
        traceId,
      };
    }
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      return {
        statusCode: status,
        code: codeForStatus(status),
        message: exception.message,
        traceId,
      };
    }
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ERROR_CODES.INTERNAL_ERROR,
      message: 'Internal server error',
      traceId,
    };
  }
}
