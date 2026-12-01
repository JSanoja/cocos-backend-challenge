import { HttpStatus, ValidationPipe, type ValidationError } from '@nestjs/common';
import { ERROR_CODES } from '@app/contracts';
import { ApiException } from './api.exception';

export interface FieldError {
  field: string;
  messages: string[];
}

/** Flattens nested errors to `{ field: 'a.b', messages }`; class rules show their virtual field. */
export function toFieldErrors(errors: ValidationError[], parent = ''): FieldError[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own = error.constraints ? [{ field, messages: Object.values(error.constraints) }] : [];
    return [...own, ...toFieldErrors(error.children ?? [], field)];
  });
}

/** coding-standards.md: whitelist + forbidNonWhitelisted + transform; 400 VALIDATION_ERROR. */
export const createValidationPipe = (): ValidationPipe =>
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) =>
      new ApiException(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
        'Request validation failed',
        toFieldErrors(errors),
      ),
  });
