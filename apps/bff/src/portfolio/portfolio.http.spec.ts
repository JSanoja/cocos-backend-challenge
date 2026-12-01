import { expectStandardError, HttpHarness } from '../../test/http-harness';
import { PATTERNS } from '@app/contracts';
import { FakeCoreApiClient, reply, rpcError } from '../../test/fake-core-api.client';
import { PORTFOLIO_EXAMPLE } from './portfolio.examples';

describe('GET /portfolio (RFC §6.1)', () => {
  let http: HttpHarness;
  const core = new FakeCoreApiClient();

  beforeAll(async () => {
    http = await HttpHarness.start(core);
  });
  afterAll(() => http.close());
  beforeEach(() => {
    core.calls.splice(0);
    core.on(PATTERNS.PORTFOLIO.GET, reply(PORTFOLIO_EXAMPLE));
  });

  it("should return core-api's portfolio of the token user", async () => {
    const result = await http.request('GET', '/portfolio', {
      token: HttpHarness.tokenFor(1, '10001'),
    });

    expect(result.status).toBe(200);
    expect(result.body).toEqual(PORTFOLIO_EXAMPLE);
    expect(core.calls).toEqual([
      { pattern: PATTERNS.PORTFOLIO.GET, payload: { traceId: result.traceId, userId: 1 } },
    ]);
  });

  it('should ignore a userId in the query and use the token (golden rule 4)', async () => {
    await http.request('GET', '/portfolio?userId=1', { token: HttpHarness.tokenFor(4) });

    expect(core.calls[0].payload).toMatchObject({ userId: 4 });
  });

  it('should answer 404 for a token whose user no longer exists', async () => {
    core.on(PATTERNS.PORTFOLIO.GET, rpcError('USER_NOT_FOUND', 'User 99 not found'));

    expectStandardError(
      await http.request('GET', '/portfolio', { token: HttpHarness.tokenFor(99) }),
      404,
      'USER_NOT_FOUND',
    );
  });

  it('should answer 401 without a token', async () => {
    expectStandardError(await http.request('GET', '/portfolio'), 401, 'UNAUTHORIZED');
    expect(core.calls).toEqual([]);
  });
});
