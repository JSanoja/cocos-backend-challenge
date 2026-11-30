import { coreApiEnvSchema } from './env.validation';

describe('core-api environment validation', () => {
  const validEnv = { CORE_API_HOST: '127.0.0.1', CORE_API_PORT: '4001' };

  it('should accept a complete configuration and coerce the port to a number', () => {
    expect(coreApiEnvSchema.parse(validEnv)).toEqual({
      NODE_ENV: 'development',
      CORE_API_HOST: '127.0.0.1',
      CORE_API_PORT: 4001,
    });
  });

  it('should report every missing variable at once', () => {
    const result = coreApiEnvSchema.safeParse({});

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => [i.path[0], i.message])).toEqual(
      expect.arrayContaining([
        ['CORE_API_HOST', 'is required'],
        ['CORE_API_PORT', 'is required'],
      ]),
    );
  });

  it('should reject a non numeric port', () => {
    const result = coreApiEnvSchema.safeParse({ ...validEnv, CORE_API_PORT: 'abc' });

    expect(result.error?.issues.map((i) => i.path[0])).toEqual(['CORE_API_PORT']);
  });
});
