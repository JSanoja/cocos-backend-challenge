// Must stay first: sets process.env before AppModule's ConfigModule.forRoot runs.
import { TEST_JWT_SECRET } from './test-env';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { sign } from 'jsonwebtoken';
import { AppModule } from '../src/app.module';
import { CORE_API_CLIENT } from '../src/core-api-client/core-api-client.tokens';
import { setupSwagger } from '../src/http/swagger';
import { TRACE_ID_HEADER } from '../src/http/trace-id';
import type { FakeCoreApiClient } from './fake-core-api.client';

export interface HttpResult {
  status: number;
  body: Record<string, unknown>;
  traceId: string | null;
}

/**
 * The real BFF (AppModule: guard, pipe, filter, middleware, Swagger) on an ephemeral port,
 * with core-api replaced by a fake at the TCP ClientProxy. Requests go through `fetch`.
 */
export class HttpHarness {
  private constructor(
    private readonly app: INestApplication<Server>,
    private readonly baseUrl: string,
  ) {}

  static async start(core: FakeCoreApiClient): Promise<HttpHarness> {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CORE_API_CLIENT)
      .useValue(core)
      .compile();
    const app = moduleRef.createNestApplication<INestApplication<Server>>({ logger: false });
    setupSwagger(app);
    await app.listen(0);
    const { port } = app.getHttpServer().address() as AddressInfo;
    return new HttpHarness(app, `http://127.0.0.1:${port}`);
  }

  /** A token signed like AuthService does (claims `sub` + `acc`). */
  static tokenFor(userId: number, accountNumber: string | null = null): string {
    return sign({ sub: String(userId), acc: accountNumber }, TEST_JWT_SECRET, { expiresIn: 3600 });
  }

  async request(
    method: string,
    path: string,
    { token, body }: { token?: string; body?: unknown } = {},
  ): Promise<HttpResult> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return {
      status: res.status,
      body: (text ? JSON.parse(text) : {}) as Record<string, unknown>,
      traceId: res.headers.get(TRACE_ID_HEADER),
    };
  }

  close(): Promise<void> {
    return this.app.close();
  }
}

/** The standard error body (coding-standards.md), with the traceId of the response header. */
export const expectStandardError = (result: HttpResult, statusCode: number, code: string) => {
  expect(result.status).toBe(statusCode);
  expect(result.body).toMatchObject({ statusCode, code, message: expect.any(String) as unknown });
  expect(result.body.traceId).toBe(result.traceId);
};
