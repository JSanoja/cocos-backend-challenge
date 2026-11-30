import type { ConfigModuleOptions } from '@nestjs/config';
import { z } from 'zod';

/** Env values are always strings; a missing one reads "is required" instead of "received NaN". */
export const requiredString = () =>
  z.string({ error: (issue) => (issue.input === undefined ? 'is required' : undefined) });

export const nodeEnvSchema = z.enum(['development', 'production', 'test']).default('development');

export const portSchema = requiredString().pipe(z.coerce.number<string>().int().min(1).max(65535));

export const hostSchema = requiredString().trim().min(1);

/**
 * Builds the `validate` function for `ConfigModule.forRoot`.
 * - Reports every invalid variable at once (fail fast at bootstrap).
 * - Never echoes the rejected values: they may be secrets with a typo.
 * - Returns only declared variables (z.object strips unknown keys); with
 *   `skipProcessEnv: true`, ConfigService serves nothing else.
 */
export const createEnvValidator =
  <S extends z.ZodObject>(schema: S) =>
  (config: Record<string, unknown>): z.infer<S> => {
    const result = schema.safeParse(config);
    if (!result.success) {
      const problems = result.error.issues
        .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
        .join('\n');
      throw new Error(`Invalid environment configuration:\n${problems}`);
    }
    return result.data;
  };

/** Shared ConfigModule options: single `.env`, no undeclared process.env leakage. */
export const BASE_CONFIG_OPTIONS: ConfigModuleOptions = {
  isGlobal: true,
  cache: true,
  envFilePath: ['.env'],
  skipProcessEnv: true,
};
