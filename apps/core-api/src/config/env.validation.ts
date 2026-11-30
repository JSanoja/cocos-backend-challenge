import { z } from 'zod';
import { hostSchema, nodeEnvSchema, portSchema, requiredString } from '@app/common';

/**
 * Postgres connection string. Only core-api ever reads it.
 * Error messages never include the value (it carries the password).
 */
const databaseUrlSchema = requiredString().pipe(
  z.url({ protocol: /^postgres(ql)?$/, error: 'must be a postgres:// or postgresql:// URL' }),
);

export const coreApiEnvSchema = z.object({
  NODE_ENV: nodeEnvSchema,
  CORE_API_HOST: hostSchema,
  CORE_API_PORT: portSchema,
  DATABASE_URL: databaseUrlSchema,
  DB_SSL: z.stringbool({ error: 'must be true or false' }).default(false),
});

export type CoreApiEnv = z.infer<typeof coreApiEnvSchema>;
