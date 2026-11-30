import { Controller, Get, Inject, ServiceUnavailableException } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import { HealthPingResponse, PATTERNS, ServiceStatus } from '@app/contracts';
import { CORE_API_CLIENT } from '../core-api-client/core-api-client.module';

const PING_TIMEOUT_MS = 3000;

interface HealthResponse {
  bff: ServiceStatus;
  coreApi: ServiceStatus;
}

/** Minimal health check (WU-01). WU-07 adds the DB status and auth exemptions. */
@Controller('health')
export class HealthController {
  constructor(@Inject(CORE_API_CLIENT) private readonly coreApi: ClientProxy) {}

  @Get()
  async check(): Promise<HealthResponse> {
    const coreApi = await this.pingCoreApi();
    const body: HealthResponse = { bff: 'up', coreApi };
    if (coreApi === 'down') {
      throw new ServiceUnavailableException(body);
    }
    return body;
  }

  private async pingCoreApi(): Promise<ServiceStatus> {
    try {
      const res = await firstValueFrom(
        this.coreApi
          .send<HealthPingResponse>(PATTERNS.HEALTH.PING, {})
          .pipe(timeout(PING_TIMEOUT_MS)),
      );
      return res.status;
    } catch {
      return 'down';
    }
  }
}
