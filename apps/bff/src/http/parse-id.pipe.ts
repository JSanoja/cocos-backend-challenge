import { HttpStatus, Injectable, type PipeTransform } from '@nestjs/common';
import { ERROR_CODES } from '@app/contracts';
import { ApiException } from './api.exception';

const MAX_INT = 2_147_483_647;

/** Route ids: a positive integer that fits Postgres INT; anything else is a 400. */
@Injectable()
export class ParseIdPipe implements PipeTransform<string, number> {
  transform(value: string): number {
    const id = /^[1-9]\d{0,9}$/.test(value) ? Number(value) : NaN;
    if (!Number.isSafeInteger(id) || id > MAX_INT) {
      throw new ApiException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
        'id must be a positive integer',
        [{ field: 'id', messages: ['id must be a positive integer'] }],
      );
    }
    return id;
  }
}
