import { expectStandardError, HttpHarness } from '../../test/http-harness';
import { PATTERNS } from '@app/contracts';
import { FakeCoreApiClient, reply, rpcError } from '../../test/fake-core-api.client';
import {
  CANCEL_ORDER_EXAMPLE,
  CREATED_FILLED_EXAMPLE,
  CREATED_REJECTED_EXAMPLE,
  LIST_ORDERS_EXAMPLE,
} from './orders.examples';

const JUAN = 4;

describe('Orders over HTTP (RFC §5)', () => {
  let http: HttpHarness;
  const core = new FakeCoreApiClient();
  const token = HttpHarness.tokenFor(JUAN, '10004');

  beforeAll(async () => {
    http = await HttpHarness.start(core);
  });
  afterAll(() => http.close());
  beforeEach(() => {
    core.calls.splice(0);
    core
      .on(PATTERNS.ORDERS.CREATE, reply(CREATED_FILLED_EXAMPLE))
      .on(PATTERNS.ORDERS.CANCEL, reply(CANCEL_ORDER_EXAMPLE))
      .on(PATTERNS.ORDERS.LIST, reply(LIST_ORDERS_EXAMPLE));
  });

  describe('POST /orders', () => {
    it('should create the order for the token user, with money as strings', async () => {
      const result = await http.request('POST', '/orders', {
        token,
        body: { instrumentId: 54, side: 'BUY', type: 'LIMIT', amount: 6426, price: 229.5 },
      });

      expect(result.status).toBe(201);
      expect(result.body).toEqual(CREATED_FILLED_EXAMPLE);
      expect(core.calls).toEqual([
        {
          pattern: PATTERNS.ORDERS.CREATE,
          payload: expect.objectContaining({
            instrumentId: 54,
            side: 'BUY',
            type: 'LIMIT',
            amount: '6426',
            price: '229.5',
            userId: JUAN,
            traceId: result.traceId,
          }) as unknown,
        },
      ]);
    });

    it('should answer 201, not an error, when the market rejects the order (golden rule 11)', async () => {
      core.on(PATTERNS.ORDERS.CREATE, reply(CREATED_REJECTED_EXAMPLE));

      const result = await http.request('POST', '/orders', {
        token,
        body: { instrumentId: 54, side: 'BUY', type: 'MARKET', size: 28 },
      });

      expect(result.status).toBe(201);
      expect(result.body).toMatchObject({
        order: { status: 'REJECTED' },
        rejectionReason: 'INSUFFICIENT_FUNDS',
      });
    });

    it.each([
      ['a LIMIT without price', { instrumentId: 47, side: 'BUY', type: 'LIMIT', size: 1 }, 'order'],
      [
        'size and amount together',
        { instrumentId: 47, side: 'BUY', type: 'MARKET', size: 1, amount: '9' },
        'order',
      ],
      ['a CASH_IN with cents', { side: 'CASH_IN', amount: '10.50' }, 'order'],
      [
        'a userId in the body (golden rule 4)',
        { side: 'CASH_IN', amount: '100', userId: 1 },
        'userId',
      ],
    ])('should answer 400 for %s without calling core-api', async (_case, body, field) => {
      const result = await http.request('POST', '/orders', { token, body });

      expectStandardError(result, 400, 'VALIDATION_ERROR');
      expect(result.body.details).toEqual(
        expect.arrayContaining([expect.objectContaining({ field })]),
      );
      expect(core.calls).toEqual([]);
    });

    it("should answer 404 with core-api's message for an unknown instrument", async () => {
      core.on(PATTERNS.ORDERS.CREATE, rpcError('INSTRUMENT_NOT_FOUND', 'Instrument 999 not found'));

      const result = await http.request('POST', '/orders', {
        token,
        body: { instrumentId: 999, side: 'BUY', type: 'MARKET', size: 1 },
      });

      expectStandardError(result, 404, 'INSTRUMENT_NOT_FOUND');
      expect(result.body.message).toBe('Instrument 999 not found');
    });
  });

  describe('PATCH /orders/:id/cancel', () => {
    it('should cancel the order as the token user', async () => {
      const result = await http.request('PATCH', '/orders/13/cancel', { token });

      expect(result.status).toBe(200);
      expect(result.body).toEqual(CANCEL_ORDER_EXAMPLE);
      expect(core.calls[0].payload).toEqual({ orderId: 13, userId: JUAN, traceId: result.traceId });
    });

    it.each([
      ['ORDER_NOT_FOUND', 404],
      ['ORDER_NOT_CANCELLABLE', 409],
    ])('should answer %s with HTTP %i', async (code, status) => {
      core.on(PATTERNS.ORDERS.CANCEL, rpcError(code));

      expectStandardError(await http.request('PATCH', '/orders/7/cancel', { token }), status, code);
    });

    it.each(['abc', '0', '-1', '1.5', '99999999999'])(
      'should answer 400 for the id %s without calling core-api',
      async (id) => {
        expectStandardError(
          await http.request('PATCH', `/orders/${id}/cancel`, { token }),
          400,
          'VALIDATION_ERROR',
        );
        expect(core.calls).toEqual([]);
      },
    );
  });

  describe('GET /orders', () => {
    it('should list the orders of the token user, filtered by status', async () => {
      const result = await http.request('GET', '/orders?status=NEW', { token });

      expect(result.status).toBe(200);
      expect(result.body).toEqual(LIST_ORDERS_EXAMPLE);
      expect(core.calls[0].payload).toEqual({
        status: 'NEW',
        userId: JUAN,
        traceId: result.traceId,
      });
    });

    it.each([
      ['an unknown status', '/orders?status=DONE'],
      ['a userId in the query (golden rule 4)', '/orders?userId=1'],
    ])('should answer 400 for %s', async (_case, path) => {
      expectStandardError(await http.request('GET', path, { token }), 400, 'VALIDATION_ERROR');
      expect(core.calls).toEqual([]);
    });
  });

  it.each([
    ['POST', '/orders'],
    ['PATCH', '/orders/13/cancel'],
    ['GET', '/orders'],
  ])('should answer 401 to %s %s without a token', async (method, path) => {
    expectStandardError(
      await http.request(method, path, { body: method === 'POST' ? {} : undefined }),
      401,
      'UNAUTHORIZED',
    );
    expect(core.calls).toEqual([]);
  });
});
