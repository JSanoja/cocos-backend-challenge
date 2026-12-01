import { Controller, Logger } from '@nestjs/common';
import { MessagePattern } from '@nestjs/microservices';
import { DataSource } from 'typeorm';
import { PATTERNS } from '@app/contracts';
import type { HealthPingResponse, ServiceStatus } from '@app/contracts';

export const DB_PING_TIMEOUT_MS = 2000;

/** `health.ping`: core-api is up if it answers; `db` is a `SELECT 1` with a short timeout. */
@Controller()
export class HealthController {
  private readonly logger = new Logger('Health');

  constructor(private readonly dataSource: DataSource) {}

  @MessagePattern(PATTERNS.HEALTH.PING)
  async ping(): Promise<HealthPingResponse> {
    return { status: 'up', db: await this.pingDatabase() };
  }

  private async pingDatabase(): Promise<ServiceStatus> {
    let timer: NodeJS.Timeout | undefined;
    const timedOut = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('db ping timeout')), DB_PING_TIMEOUT_MS);
    });
    try {
      await Promise.race([this.dataSource.query('SELECT 1'), timedOut]);
      return 'up';
    } catch (error) {
      // The driver message may include the host; log only the error class.
      this.logger.warn(`db ping failed: ${error instanceof Error ? error.name : 'unknown'}`);
      return 'down';
    } finally {
      clearTimeout(timer);
    }
  }
}
