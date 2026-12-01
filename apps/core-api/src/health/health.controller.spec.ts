import type { DataSource } from 'typeorm';
import { HealthController } from './health.controller';

const dataSource = (query: () => Promise<unknown>) => ({ query }) as unknown as DataSource;

describe('health.ping in core-api', () => {
  it('should report the database up when SELECT 1 answers', async () => {
    const controller = new HealthController(dataSource(() => Promise.resolve([{ '?column?': 1 }])));

    expect(await controller.ping()).toEqual({ status: 'up', db: 'up' });
  });

  it('should report the database down, not fail, when the query fails', async () => {
    const controller = new HealthController(
      dataSource(() => Promise.reject(new Error('ECONNREFUSED'))),
    );

    expect(await controller.ping()).toEqual({ status: 'up', db: 'down' });
  });
});
