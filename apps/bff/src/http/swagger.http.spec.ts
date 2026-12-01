import { HttpHarness } from '../../test/http-harness';
import { FakeCoreApiClient } from '../../test/fake-core-api.client';

type Operation = { security?: unknown; responses: Record<string, unknown> };

describe('Swagger /docs-json', () => {
  let http: HttpHarness;
  let paths: Record<string, Record<string, Operation>>;

  beforeAll(async () => {
    http = await HttpHarness.start(new FakeCoreApiClient());
    paths = (await http.request('GET', '/docs-json')).body.paths as typeof paths;
  });
  afterAll(() => http.close());

  it('should document every endpoint of RFC §5', () => {
    const operations = Object.entries(paths).flatMap(([path, methods]) =>
      Object.keys(methods).map((method) => `${method.toUpperCase()} ${path}`),
    );

    expect(operations.sort()).toEqual(
      [
        'GET /auth/me',
        'GET /health',
        'GET /instruments',
        'GET /orders',
        'GET /portfolio',
        'PATCH /orders/{id}/cancel',
        'POST /auth/token',
        'POST /orders',
      ].sort(),
    );
  });

  it('should require the bearer token everywhere except /auth/token and /health', () => {
    const open = Object.entries(paths)
      .flatMap(([path, methods]) =>
        Object.entries(methods).map(([method, op]) => ({ route: `${method} ${path}`, op })),
      )
      .filter(({ op }) => op.security === undefined)
      .map(({ route }) => route);

    expect(open.sort()).toEqual(['get /health', 'post /auth/token']);
  });

  it('should document the 201 of POST /orders with a REJECTED example', () => {
    expect(JSON.stringify(paths['/orders'].post.responses['201'])).toContain('INSUFFICIENT_FUNDS');
  });
});
