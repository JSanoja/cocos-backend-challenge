import type { ArgumentsHost } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import { DomainError } from '../domain/domain-error';
import { DomainErrorRpcFilter, toRpcErrorPayload } from './domain-error-rpc.filter';

const rpcHost = (data: unknown, pattern = 'instruments.search'): ArgumentsHost =>
  ({
    switchToRpc: () => ({
      getData: () => data,
      getContext: () => ({ getPattern: () => pattern }),
    }),
  }) as unknown as ArgumentsHost;

describe('DomainErrorRpcFilter', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });
  afterAll(() => jest.restoreAllMocks());

  it('should send a domain error with its contract code, message and details', () => {
    const error = new DomainError(
      'VALIDATION_ERROR',
      'At least one of q, ticker or name is required',
      {
        fields: ['q', 'ticker', 'name'],
      },
    );

    expect(toRpcErrorPayload(error)).toEqual({
      code: 'VALIDATION_ERROR',
      message: 'At least one of q, ticker or name is required',
      details: { fields: ['q', 'ticker', 'name'] },
    });
  });

  it('should hide the message of an unexpected error behind INTERNAL_ERROR', () => {
    const payload = toRpcErrorPayload(new Error('connection to db.internal failed'));

    expect(payload).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal error' });
  });

  it('should emit the payload as the RPC error the client receives', async () => {
    const filter = new DomainErrorRpcFilter();
    const result$ = filter.catch(
      new DomainError('ORDER_NOT_FOUND', 'Order 9 not found'),
      rpcHost({ traceId: 't-1' }),
    );

    await expect(firstValueFrom(result$)).rejects.toEqual({
      code: 'ORDER_NOT_FOUND',
      message: 'Order 9 not found',
    });
  });

  it('should log unexpected errors with pattern and traceId, without the payload', async () => {
    const filter = new DomainErrorRpcFilter();
    const error = new Error('boom');

    await expect(
      firstValueFrom(filter.catch(error, rpcHost({ traceId: 't-2', q: 'secret-ish' }))),
    ).rejects.toMatchObject({ code: 'INTERNAL_ERROR' });
    expect(Logger.prototype.error).toHaveBeenCalledWith(
      'pattern=instruments.search traceId=t-2 unexpected error',
      error.stack,
    );
  });
});
