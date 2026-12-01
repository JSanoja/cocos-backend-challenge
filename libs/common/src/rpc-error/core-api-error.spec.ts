// @app/contracts declares decorated DTOs; a bare test must load reflect-metadata.
import 'reflect-metadata';
import { TimeoutError } from 'rxjs';
import { ERROR_CODES } from '@app/contracts';
import { HTTP_STATUS_BY_CODE, toCoreApiError } from './core-api-error';

describe('core-api errors seen by the BFF', () => {
  it.each([
    ['VALIDATION_ERROR', 400],
    ['UNAUTHORIZED', 401],
    ['USER_NOT_FOUND', 404],
    ['INSTRUMENT_NOT_FOUND', 404],
    ['ORDER_NOT_FOUND', 404],
    ['ORDER_NOT_CANCELLABLE', 409],
    ['INTERNAL_ERROR', 500],
    ['CORE_UNAVAILABLE', 503],
    ['CORE_TIMEOUT', 504],
  ] as const)('should answer %s with HTTP %i (coding-standards.md)', (code, status) => {
    expect(HTTP_STATUS_BY_CODE[code]).toBe(status);
  });

  it('should keep the code, message and details that core-api sent', () => {
    const payload = {
      code: 'ORDER_NOT_CANCELLABLE',
      message: 'Order 7 is FILLED',
      details: { status: 'FILLED' },
    };

    expect(toCoreApiError(payload)).toEqual(payload);
  });

  it('should turn an rxjs timeout into CORE_TIMEOUT', () => {
    expect(toCoreApiError(new TimeoutError())).toMatchObject({ code: ERROR_CODES.CORE_TIMEOUT });
  });

  it.each(['ECONNREFUSED', 'ECONNRESET'])(
    'should turn a %s socket error into CORE_UNAVAILABLE',
    (code) => {
      const error = Object.assign(new Error(`connect ${code} 127.0.0.1:4001`), { code });

      expect(toCoreApiError(error)).toMatchObject({ code: ERROR_CODES.CORE_UNAVAILABLE });
    },
  );

  it.each([
    ['a plain Error', new Error('secret internals')],
    ['an object with an unknown code', { code: 'DROP_TABLE', message: 'x' }],
    ['a string', 'boom'],
  ])('should hide %s behind a generic INTERNAL_ERROR', (_case, error) => {
    expect(toCoreApiError(error)).toEqual({
      code: ERROR_CODES.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  });
});
