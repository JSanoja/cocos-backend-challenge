import { expectStandardError, HttpHarness } from '../../test/http-harness';
import { PATTERNS } from '@app/contracts';
import { FakeCoreApiClient, reply } from '../../test/fake-core-api.client';
import { INSTRUMENT_SEARCH_EXAMPLE } from './instruments.examples';

describe('GET /instruments (BR-12)', () => {
  let http: HttpHarness;
  const core = new FakeCoreApiClient();
  const token = HttpHarness.tokenFor(4, '10004');

  beforeAll(async () => {
    http = await HttpHarness.start(core);
  });
  afterAll(() => http.close());
  beforeEach(() => {
    core.calls.splice(0);
    core.on(PATTERNS.INSTRUMENTS.SEARCH, reply(INSTRUMENT_SEARCH_EXAMPLE));
  });

  it('should search with numeric paging and without a userId (A-20)', async () => {
    const result = await http.request('GET', '/instruments?q=pampa&limit=5&offset=10', { token });

    expect(result.status).toBe(200);
    expect(result.body).toEqual(INSTRUMENT_SEARCH_EXAMPLE);
    expect(core.calls[0].payload).toEqual({
      q: 'pampa',
      limit: 5,
      offset: 10,
      traceId: result.traceId,
    });
  });

  it.each([
    ['no criteria', '/instruments?limit=5'],
    ['a page above 100', '/instruments?q=pa&limit=101'],
    ['an unknown parameter', '/instruments?q=pa&userId=1'],
  ])('should answer 400 for %s without calling core-api', async (_case, path) => {
    expectStandardError(await http.request('GET', path, { token }), 400, 'VALIDATION_ERROR');
    expect(core.calls).toEqual([]);
  });

  it('should answer 401 without a token', async () => {
    expectStandardError(await http.request('GET', '/instruments?q=pa'), 401, 'UNAUTHORIZED');
  });
});
