import { z } from 'zod';
import { hostSchema, nodeEnvSchema, portSchema } from '@app/common';

/**
 * Variables the BFF needs today. JWT_SECRET / JWT_EXPIRES_IN are added in WU-06.
 * The BFF never receives DATABASE_URL.
 */
export const bffEnvSchema = z.object({
  NODE_ENV: nodeEnvSchema,
  BFF_PORT: portSchema,
  CORE_API_HOST: hostSchema,
  CORE_API_PORT: portSchema,
});

export type BffEnv = z.infer<typeof bffEnvSchema>;
