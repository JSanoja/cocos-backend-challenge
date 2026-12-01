import { expectStandardError, HttpHarness } from '../../test/http-harness';
import { PATTERNS } from '@app/contracts';
import { FakeCoreApiClient, reply, rpcError } from '../../test/fake-core-api.client';

describe('GET /health (public)', () => {
  let http: HttpHarness;
  const core = new FakeCoreApiClient();

  beforeAll(async () => {
    http = await HttpHarness.start(core);
  });
  afterAll(() => http.close());

  it('should report everything up without a token', async () => {
    core.on(PATTERNS.HEALTH.PING, reply({ status: 'up', db: 'up' }));

    const result = await http.request('GET', '/health');

    expect(result.status).toBe(200);
    expect(result.body).toEqual({ bff: 'up', coreApi: 'up', db: 'up' });
  });

  it('should answer 503 with the status in details when the database is down', async () => {
    core.on(PATTERNS.HEALTH.PING, reply({ status: 'up', db: 'down' }));

    const result = await http.request('GET', '/health');

    expectStandardError(result, 503, 'CORE_UNAVAILABLE');
    expect(result.body.details).toEqual({ bff: 'up', coreApi: 'up', db: 'down' });
  });

  it('should answer 503 when core-api does not answer', async () => {
    core.on(PATTERNS.HEALTH.PING, rpcError('INTERNAL_ERROR'));

    const result = await http.request('GET', '/health');

    expectStandardError(result, 503, 'CORE_UNAVAILABLE');
    expect(result.body.details).toEqual({ bff: 'up', coreApi: 'down', db: 'down' });
  });
});
