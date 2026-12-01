import { Controller, Get, HttpStatus, Inject } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import { ERROR_CODES, HealthPingResponse, PATTERNS, ServiceStatus } from '@app/contracts';
import { Public } from '../auth/public.decorator';
import { CORE_API_CLIENT } from '../core-api-client/core-api-client.module';
import { ApiException } from '../http/api.exception';

const PING_TIMEOUT_MS = 3000;

interface HealthResponse {
  bff: ServiceStatus;
  coreApi: ServiceStatus;
}

/** Minimal health check (WU-01), public (RFC §8). WU-07 adds the DB status. */
@Public()
@Controller('health')
export class HealthController {
  constructor(@Inject(CORE_API_CLIENT) private readonly coreApi: ClientProxy) {}

  @Get()
  async check(): Promise<HealthResponse> {
    const coreApi = await this.pingCoreApi();
    const body: HealthResponse = { bff: 'up', coreApi };
    if (coreApi === 'down') {
      throw new ApiException(
        HttpStatus.SERVICE_UNAVAILABLE,
        ERROR_CODES.CORE_UNAVAILABLE,
        'core-api is unavailable',
        body,
      );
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
