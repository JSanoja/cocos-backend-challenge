/**
 * Import FIRST in specs that build AppModule: ConfigModule.forRoot runs when app.module
 * is loaded, and process.env overrides any local `.env`, so tests never depend on it.
 */
export const TEST_JWT_SECRET = 'test-only-secret-with-at-least-32-characters!!';

Object.assign(process.env, {
  BFF_PORT: '3999',
  CORE_API_HOST: '127.0.0.1',
  CORE_API_PORT: '4999',
  JWT_SECRET: TEST_JWT_SECRET,
  JWT_EXPIRES_IN: '1h',
});
