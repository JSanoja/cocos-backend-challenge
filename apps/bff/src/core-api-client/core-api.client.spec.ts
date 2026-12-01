import { HttpStatus } from '@nestjs/common';
import type { ClientProxy } from '@nestjs/microservices';
import { NEVER } from 'rxjs';
import { FakeCoreApiClient, reply, rpcError } from '../../test/fake-core-api.client';
import { ApiException } from '../http/api.exception';
import { CoreApiClient } from './core-api.client';

describe('CoreApiClient', () => {
  const clientWith = (fake: FakeCoreApiClient, timeoutMs = 50) =>
    new CoreApiClient(fake as unknown as ClientProxy, timeoutMs);

  const failureOf = async (promise: Promise<unknown>): Promise<ApiException> => {
    try {
      await promise;
    } catch (error) {
      if (error instanceof ApiException) return error;
      throw error;
    }
    throw new Error('expected an ApiException');
  };

  it('should send the payload with its traceId and return the answer', async () => {
    const fake = new FakeCoreApiClient().on('orders.list', reply({ items: [] }));

    expect(await clientWith(fake).send('orders.list', { traceId: 't-1', userId: 4 })).toEqual({
      items: [],
    });
    expect(fake.calls).toEqual([
      { pattern: 'orders.list', payload: { traceId: 't-1', userId: 4 } },
    ]);
  });

  it.each([
    ['ORDER_NOT_FOUND', HttpStatus.NOT_FOUND],
    ['ORDER_NOT_CANCELLABLE', HttpStatus.CONFLICT],
    ['VALIDATION_ERROR', HttpStatus.BAD_REQUEST],
    ['INTERNAL_ERROR', HttpStatus.INTERNAL_SERVER_ERROR],
  ])('should turn a core-api %s into HTTP %i with the same code', async (code, status) => {
    const fake = new FakeCoreApiClient().on('orders.cancel', rpcError(code, 'from core'));

    const error = await failureOf(clientWith(fake).send('orders.cancel', { traceId: 't' }));

    expect(error.getStatus()).toBe(status);
    expect(error).toMatchObject({ code, message: 'from core' });
  });

  it('should answer 504 CORE_TIMEOUT when core-api does not reply in time', async () => {
    const fake = new FakeCoreApiClient().on('portfolio.get', () => NEVER);

    const error = await failureOf(clientWith(fake, 20).send('portfolio.get', { traceId: 't' }));

    expect(error.getStatus()).toBe(HttpStatus.GATEWAY_TIMEOUT);
    expect(error.code).toBe('CORE_TIMEOUT');
  });

  it('should answer 503 CORE_UNAVAILABLE when core-api is not listening', async () => {
    const fake = new FakeCoreApiClient().on('portfolio.get', () => {
      throw Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:4001'), {
        code: 'ECONNREFUSED',
      });
    });

    const error = await failureOf(clientWith(fake).send('portfolio.get', { traceId: 't' }));

    expect(error.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
    expect(error.code).toBe('CORE_UNAVAILABLE');
  });
});
