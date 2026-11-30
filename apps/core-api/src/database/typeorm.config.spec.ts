import { buildTypeOrmOptions, DB_POOL_MAX, ORM_ENTITIES } from './typeorm.config';

describe('TypeORM configuration for the Cocos database', () => {
  // Fake credentials: tests never use the real connection string.
  const env = {
    DATABASE_URL: 'postgresql://user:fake-secret@db.example.test:5432/app',
    DB_SSL: true,
  };
  const options = buildTypeOrmOptions(env);

  it('should never synchronize the schema (no DDL on the Cocos database)', () => {
    expect(options.synchronize).toBe(false);
    expect(options.dropSchema).toBe(false);
  });

  it('should never run or declare migrations', () => {
    expect(options.migrationsRun).toBe(false);
    expect(options.migrations).toEqual([]);
  });

  it('should not log queries, whose parameters may carry user data', () => {
    expect(options.logging).toEqual(['error', 'warn']);
  });

  it('should use a small pool and retry the first connection (Neon cold start)', () => {
    expect(options.extra).toMatchObject({ max: DB_POOL_MAX });
    expect(DB_POOL_MAX).toBeLessThanOrEqual(5);
    expect(options.retryAttempts).toBeGreaterThan(0);
    expect(options.verboseRetryLog).toBe(false);
  });

  it('should enable TLS only when DB_SSL is true', () => {
    expect(options.ssl).toEqual({ rejectUnauthorized: false });
    expect(buildTypeOrmOptions({ ...env, DB_SSL: false }).ssl).toBe(false);
  });

  it('should map exactly the four existing tables', () => {
    expect(options.entities).toEqual(ORM_ENTITIES);
    expect(ORM_ENTITIES).toHaveLength(4);
  });
});
