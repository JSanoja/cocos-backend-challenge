import { z } from 'zod';
import { hostSchema, nodeEnvSchema, portSchema } from '@app/common';

/**
 * Variables core-api needs today. DATABASE_URL / DB_SSL are added in WU-02.
 * core-api is the only process that will ever read DATABASE_URL.
 */
export const coreApiEnvSchema = z.object({
  NODE_ENV: nodeEnvSchema,
  CORE_API_HOST: hostSchema,
  CORE_API_PORT: portSchema,
});

export type CoreApiEnv = z.infer<typeof coreApiEnvSchema>;
