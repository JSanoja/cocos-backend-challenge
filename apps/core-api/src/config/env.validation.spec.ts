import { createEnvValidator } from '@app/common';
import { coreApiEnvSchema } from './env.validation';

describe('core-api environment validation', () => {
  // Fake credentials: tests never use the real connection string.
  const fakeUrl = 'postgresql://user:fake-secret@db.example.test:5432/app?sslmode=require';
  const validEnv = {
    CORE_API_HOST: '127.0.0.1',
    CORE_API_PORT: '4001',
    DATABASE_URL: fakeUrl,
    DB_SSL: 'true',
  };

  it('should accept a complete configuration and coerce port and DB_SSL', () => {
    expect(coreApiEnvSchema.parse(validEnv)).toEqual({
      NODE_ENV: 'development',
      CORE_API_HOST: '127.0.0.1',
      CORE_API_PORT: 4001,
      DATABASE_URL: fakeUrl,
      DB_SSL: true,
    });
  });

  it('should default DB_SSL to false when it is not set', () => {
    expect(coreApiEnvSchema.parse({ ...validEnv, DB_SSL: undefined }).DB_SSL).toBe(false);
  });

  it('should report every missing variable at once', () => {
    const result = coreApiEnvSchema.safeParse({});

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => [i.path[0], i.message])).toEqual(
      expect.arrayContaining([
        ['CORE_API_HOST', 'is required'],
        ['CORE_API_PORT', 'is required'],
        ['DATABASE_URL', 'is required'],
      ]),
    );
  });

  it('should reject a non numeric port', () => {
    const result = coreApiEnvSchema.safeParse({ ...validEnv, CORE_API_PORT: 'abc' });

    expect(result.error?.issues.map((i) => i.path[0])).toEqual(['CORE_API_PORT']);
  });

  it.each([
    ['a non postgres protocol', 'mysql://user:fake-secret@db.example.test/app'],
    ['a value that is not a URL', 'fake-secret-not-a-url'],
  ])('should reject DATABASE_URL with %s', (_case, url) => {
    const result = coreApiEnvSchema.safeParse({ ...validEnv, DATABASE_URL: url });

    expect(result.error?.issues.map((i) => i.path[0])).toEqual(['DATABASE_URL']);
  });

  it('should reject a DB_SSL that is not a boolean', () => {
    const result = coreApiEnvSchema.safeParse({ ...validEnv, DB_SSL: 'maybe' });

    expect(result.error?.issues.map((i) => i.path[0])).toEqual(['DB_SSL']);
  });

  it('should never echo the connection string when it is invalid', () => {
    const validate = createEnvValidator(coreApiEnvSchema);
    const run = () =>
      validate({ ...validEnv, DATABASE_URL: 'mysql://user:fake-secret@db.example.test/app' });

    expect(run).toThrow(/DATABASE_URL/);
    expect(run).not.toThrow(/fake-secret/);
  });
});
