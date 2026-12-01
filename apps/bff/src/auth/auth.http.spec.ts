import { TEST_JWT_SECRET } from '../../test/test-env';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { sign } from 'jsonwebtoken';
import { throwError } from 'rxjs';
import { PATTERNS } from '@app/contracts';
import { AppModule } from '../app.module';
import { CORE_API_CLIENT } from '../core-api-client/core-api-client.module';
import { setupSwagger } from '../http/swagger';
import { TRACE_ID_HEADER } from '../http/trace-id';
import { FakeCoreApiClient, reply, rpcError } from '../../test/fake-core-api.client';

/** juan@test.com in the seed. */
const JUAN = { userId: 4, accountNumber: '10004' };

describe('BFF auth over HTTP (ADR-007)', () => {
  let app: INestApplication<Server>;
  let core: FakeCoreApiClient;
  let baseUrl: string;

  beforeAll(async () => {
    core = new FakeCoreApiClient()
      .on(PATTERNS.HEALTH.PING, reply({ status: 'up', db: 'up' }))
      .on(PATTERNS.USERS.FIND_BY_IDENTIFIER, ({ email, accountNumber }) =>
        email === 'juan@test.com' || accountNumber === '10004'
          ? reply(JUAN)()
          : rpcError('USER_NOT_FOUND', 'User not found')(),
      );
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CORE_API_CLIENT)
      .useValue(core)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    setupSwagger(app);
    await app.listen(0);
    baseUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
  });

  afterAll(() => app.close());
  beforeEach(() => core.calls.splice(0));

  const post = (path: string, body: unknown) =>
    fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  const get = (path: string, token?: string) =>
    fetch(`${baseUrl}${path}`, token ? { headers: { authorization: `Bearer ${token}` } } : {});
  const tokenFor = async (body: unknown): Promise<string> =>
    ((await (await post('/auth/token', body)).json()) as { accessToken: string }).accessToken;
  const claimsOf = (token: string): Record<string, unknown> =>
    JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()) as Record<string, unknown>;

  const expectStandardError = async (res: Response, statusCode: number, code: string) => {
    const body = (await res.json()) as Record<string, unknown>;
    expect(res.status).toBe(statusCode);
    expect(body).toMatchObject({ statusCode, code, message: expect.any(String) as unknown });
    expect(body.traceId).toBe(res.headers.get(TRACE_ID_HEADER));
    return body;
  };

  describe('POST /auth/token', () => {
    it('should issue a Bearer token for an existing email, with the userId as `sub`', async () => {
      const res = await post('/auth/token', { email: 'juan@test.com' });
      const body = (await res.json()) as { accessToken: string };

      expect(res.status).toBe(200);
      expect(body).toEqual({
        accessToken: expect.any(String) as unknown,
        tokenType: 'Bearer',
        expiresIn: 3600,
      });
      const claims = claimsOf(body.accessToken);
      expect(claims).toMatchObject({ sub: '4', acc: '10004' });
      expect(claims.exp).toBe((claims.iat as number) + 3600);
      expect(JSON.stringify(claims)).not.toContain('@'); // no email in the token
    });

    it('should accept an account number and send core-api only the identifier and a traceId', async () => {
      const res = await post('/auth/token', { accountNumber: '10004' });

      expect(res.status).toBe(200);
      expect(core.calls).toEqual([
        {
          pattern: PATTERNS.USERS.FIND_BY_IDENTIFIER,
          payload: { traceId: res.headers.get(TRACE_ID_HEADER), accountNumber: '10004' },
        },
      ]);
    });

    it('should answer 401 for a user that does not exist', async () => {
      const body = await expectStandardError(
        await post('/auth/token', { email: 'nobody@test.com' }),
        401,
        'UNAUTHORIZED',
      );
      expect(body.message).toBe('Invalid credentials');
    });

    it.each([
      ['both identifiers', { email: 'juan@test.com', accountNumber: '10004' }, 'identifier'],
      ['no identifier', {}, 'identifier'],
      ['a userId in the body (golden rule 4)', { email: 'juan@test.com', userId: 1 }, 'userId'],
    ])('should answer 400 without calling core-api for %s', async (_case, payload, field) => {
      const body = await expectStandardError(
        await post('/auth/token', payload),
        400,
        'VALIDATION_ERROR',
      );
      expect(body.details).toEqual(expect.arrayContaining([expect.objectContaining({ field })]));
      expect(core.calls).toEqual([]);
    });

    it('should answer 503 when core-api is down', async () => {
      core.on(PATTERNS.USERS.FIND_BY_IDENTIFIER, () =>
        throwError(() =>
          Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }),
        ),
      );
      try {
        await expectStandardError(
          await post('/auth/token', { email: 'juan@test.com' }),
          503,
          'CORE_UNAVAILABLE',
        );
      } finally {
        core.on(PATTERNS.USERS.FIND_BY_IDENTIFIER, reply(JUAN));
      }
    });
  });

  describe('protected routes (global JwtAuthGuard)', () => {
    it('should give @CurrentUser() the user from the token', async () => {
      const token = await tokenFor({ email: 'juan@test.com' });
      const res = await get('/auth/me', token);

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(JUAN);
    });

    const now = () => Math.floor(Date.now() / 1000);
    it.each([
      ['no token', undefined, 'Missing or invalid bearer token'],
      ['a malformed token', 'not-a-jwt', 'Missing or invalid bearer token'],
      [
        'an expired token',
        sign({ sub: '4', acc: '10004', iat: now() - 7200, exp: now() - 3600 }, TEST_JWT_SECRET),
        'Token expired',
      ],
      [
        'a token signed with another secret',
        sign({ sub: '4', acc: '10004' }, 'another-secret-with-at-least-32-characters!!'),
        'Missing or invalid bearer token',
      ],
      [
        'an unsigned token (alg: none)',
        sign({ sub: '4', acc: '10004' }, '', { algorithm: 'none' }),
        'Missing or invalid bearer token',
      ],
      [
        'a valid signature with a non-numeric sub',
        sign({ sub: 'admin', acc: null }, TEST_JWT_SECRET),
        'Missing or invalid bearer token',
      ],
    ])('should answer 401 with %s', async (_case, token, message) => {
      const body = await expectStandardError(await get('/auth/me', token), 401, 'UNAUTHORIZED');
      expect(body.message).toBe(message);
    });

    it('should let /health through without a token (@Public)', async () => {
      const res = await get('/health');

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ bff: 'up', coreApi: 'up', db: 'up' });
    });

    it('should answer an unknown route with the standard 404', async () => {
      await expectStandardError(await get('/nope'), 404, 'NOT_FOUND');
    });
  });

  describe('Swagger', () => {
    it('should mark protected endpoints with the bearer scheme and leave the public ones open', async () => {
      const doc = (await (await get('/docs-json')).json()) as {
        components: { securitySchemes: Record<string, unknown> };
        paths: Record<string, Record<string, { security?: unknown }>>;
      };

      expect(doc.components.securitySchemes.bearer).toMatchObject({
        type: 'http',
        scheme: 'bearer',
      });
      expect(doc.paths['/auth/me'].get.security).toEqual([{ bearer: [] }]);
      expect(doc.paths['/auth/token'].post.security).toBeUndefined();
    });
  });
});
