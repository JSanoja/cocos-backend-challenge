import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';

const EXAMPLES: Record<number, { description: string; code: string; message: string }> = {
  400: {
    description: 'Malformed request',
    code: 'VALIDATION_ERROR',
    message: 'Request validation failed',
  },
  401: {
    description: 'Missing, invalid or expired token',
    code: 'UNAUTHORIZED',
    message: 'Missing or invalid bearer token',
  },
  404: {
    description: 'Not found (or not yours)',
    code: 'ORDER_NOT_FOUND',
    message: 'Order 99 not found',
  },
  409: {
    description: 'Order is not NEW anymore',
    code: 'ORDER_NOT_CANCELLABLE',
    message: 'Order 7 is FILLED and cannot be cancelled',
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

/** Documents the standard error body `{ statusCode, code, message, details?, traceId }`. */
export const ApiErrorResponses = (...statuses: number[]) =>
  applyDecorators(
    ...statuses.map((status) =>
      ApiResponse({
        status,
        description: EXAMPLES[status].description,
        schema: {
          example: {
            statusCode: status,
            code: EXAMPLES[status].code,
            message: EXAMPLES[status].message,
            traceId: '3c260c8f-3d78-40d9-8c38-d028a29baeb6',
          },
        },
      }),
    ),
  );
