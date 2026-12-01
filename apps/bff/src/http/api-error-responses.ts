import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';

interface ErrorExample {
  description: string;
  code: string;
  message: string;
  details?: unknown;
}

/** Real bodies, as the API answers them (checked against the Postman run, WU-09). */
const EXAMPLES: Record<number, ErrorExample> = {
  400: {
    description: 'Malformed request',
    code: 'VALIDATION_ERROR',
    message: 'Request validation failed',
    details: [{ field: 'order', messages: ['price is required for LIMIT orders'] }],
  },
  401: {
    description: 'Missing, invalid or expired token',
    code: 'UNAUTHORIZED',
    message: 'Missing or invalid bearer token',
  },
  404: {
    description: 'Not found (or not yours)',
    code: 'ORDER_NOT_FOUND',
    message: 'Order 5 not found',
    details: { orderId: 5 },
  },
  409: {
    description: 'Order is not NEW anymore',
    code: 'ORDER_NOT_CANCELLABLE',
    message: 'Order 25 is CANCELLED; only NEW orders can be cancelled',
    details: { orderId: 25, status: 'CANCELLED' },
  },
  503: {
    description: 'core-api unreachable',
    code: 'CORE_UNAVAILABLE',
    message: 'core-api is unavailable',
  },
  504: {
    description: 'core-api timed out',
    code: 'CORE_TIMEOUT',
    message: 'core-api did not answer in time',
  },
};

/** A status from the table above, or a status with its own example for this endpoint. */
type ErrorResponse = number | ({ status: number } & ErrorExample);

/** Documents the standard error body `{ statusCode, code, message, details?, traceId }`. */
export const ApiErrorResponses = (...responses: ErrorResponse[]) =>
  applyDecorators(
    ...responses.map((response) => {
      const [status, example] =
        typeof response === 'number' ? [response, EXAMPLES[response]] : [response.status, response];
      return ApiResponse({
        status,
        description: example.description,
        schema: {
          example: {
            statusCode: status,
            code: example.code,
            message: example.message,
            ...(example.details === undefined ? {} : { details: example.details }),
            traceId: '3c260c8f-3d78-40d9-8c38-d028a29baeb6',
          },
        },
      });
    }),
  );

/** 404 of POST /orders: the instrument, not an order. */
export const INSTRUMENT_NOT_FOUND_RESPONSE: ErrorResponse = {
  status: 404,
  description: 'Unknown instrument',
  code: 'INSTRUMENT_NOT_FOUND',
  message: 'Instrument 99999 not found',
  details: { instrumentId: 99999 },
};

/** 504 of POST /orders: the outcome is unknown, the order may exist (ADR-003). */
export const CREATE_ORDER_TIMEOUT_RESPONSE: ErrorResponse = {
  status: 504,
  description:
    'core-api timed out. The order may still have been created: check GET /orders before retrying.',
  code: 'CORE_TIMEOUT',
  message: 'core-api did not answer in time',
};
