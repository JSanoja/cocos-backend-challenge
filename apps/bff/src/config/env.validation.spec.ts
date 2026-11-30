import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { BASE_CONFIG_OPTIONS, createEnvValidator } from '@app/common';
import { bffEnvSchema } from './env.validation';

describe('bff environment validation', () => {
  const validEnv = { BFF_PORT: '3000', CORE_API_HOST: 'localhost', CORE_API_PORT: '4001' };

  it('should accept a complete configuration and coerce ports to numbers', () => {
    expect(bffEnvSchema.parse(validEnv)).toMatchObject({ BFF_PORT: 3000, CORE_API_PORT: 4001 });
  });

  it('should report every missing variable at once', () => {
    const result = bffEnvSchema.safeParse({});

    expect(result.error?.issues.map((i) => i.path[0])).toEqual(
      expect.arrayContaining(['BFF_PORT', 'CORE_API_HOST', 'CORE_API_PORT']),
    );
  });

  it('should reject a port out of range', () => {
    const result = bffEnvSchema.safeParse({ ...validEnv, BFF_PORT: '70000' });

    expect(result.error?.issues.map((i) => i.path[0])).toEqual(['BFF_PORT']);
  });

  describe('through ConfigModule (same options the app uses)', () => {
    const originalEnv = process.env;

    afterEach(() => {
      process.env = originalEnv;
    });

    it('should never serve DATABASE_URL to the BFF even if it is in the environment', async () => {
      process.env = { ...originalEnv, ...validEnv, DATABASE_URL: 'postgresql://placeholder' };

      const moduleRef = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({
            ...BASE_CONFIG_OPTIONS,
            ignoreEnvFile: true,
            validate: createEnvValidator(bffEnvSchema),
          }),
        ],
      }).compile();
      const config = moduleRef.get(ConfigService);

      expect(config.get('BFF_PORT')).toBe(3000);
      expect(config.get('DATABASE_URL')).toBeUndefined();
    });
  });
});
