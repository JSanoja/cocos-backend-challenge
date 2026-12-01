import { HttpException } from '@nestjs/common';
import type { ErrorCode } from '@app/contracts';

/** An HTTP error with an explicit contract code; the filter renders it as is. */
export class ApiException extends HttpException {
  constructor(
    status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message, status);
  }
}
