import { z } from 'zod';
import { hostSchema, nodeEnvSchema, portSchema, requiredString } from '@app/common';

const UNIT_SECONDS = { s: 1, m: 60, h: 3600, d: 86400 } as const;
const MAX_EXPIRES_IN_SECONDS = 7 * UNIT_SECONDS.d;

/** `JWT_EXPIRES_IN`: `<n>` seconds or `<n>s|m|h|d` (e.g. `1h`), parsed to seconds (A-28). */
export const expiresInSchema = requiredString()
  .trim()
  .regex(/^\d+[smhd]?$/, 'must look like 3600, 90s, 15m, 1h or 1d')
  .transform((value) => {
    const unit = /[smhd]$/.test(value) ? (value.at(-1) as keyof typeof UNIT_SECONDS) : 's';
    return Number.parseInt(value, 10) * UNIT_SECONDS[unit];
  })
  .pipe(z.number().int().min(60).max(MAX_EXPIRES_IN_SECONDS));

/** Variables the BFF needs. The BFF never receives DATABASE_URL. */
export const bffEnvSchema = z.object({
  NODE_ENV: nodeEnvSchema,
  BFF_PORT: portSchema,
  CORE_API_HOST: hostSchema,
  CORE_API_PORT: portSchema,
  /** HS256 key: at least 32 characters (256 bits of a random string). */
  JWT_SECRET: requiredString().min(32, 'must be at least 32 characters'),
  /** Seconds after parsing. */
  JWT_EXPIRES_IN: expiresInSchema,
});

export type BffEnv = z.infer<typeof bffEnvSchema>;
